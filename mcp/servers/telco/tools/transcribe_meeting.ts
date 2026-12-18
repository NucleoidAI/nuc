import { SpeakerTranscript, Tool, TranscribeMeetingInput } from "./types";
import { toolError, toolResult } from "./meeting_result";

import fs from "fs";
import logger from "../../../logger/logger.js";
import path from "path";

const MOCK = false;

const POLL_INTERVAL_MS = 3_000;
const POLL_TIMEOUT_MS = 9 * 60_000;
const MAX_CONSECUTIVE_SERVER_ERRORS = 5;

const MIX_FILE_STEM = "meeting-audio";

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function buildAudioForm(filePath: string): Promise<FormData> {
  const audioBuffer = await fs.promises.readFile(filePath);
  const form = new FormData();
  form.append(
    "file",
    new Blob([audioBuffer], { type: "audio/mpeg" }),
    path.basename(filePath),
  );
  return form;
}

async function transcribeFileOpenAI(
  filePath: string,
  baseUrl: string,
): Promise<string> {
  const form = await buildAudioForm(filePath);
  form.append("model", process.env.ASR_MODEL || "openai/whisper-large-v3");
  form.append("response_format", "json");
  form.append("language", process.env.ASR_LANGUAGE || "tr");

  const headers: Record<string, string> = {};
  if (process.env.ASR_API_KEY) {
    headers.Authorization = `Bearer ${process.env.ASR_API_KEY}`;
  }

  const response = await fetch(
    `${baseUrl.replace(/\/+$/, "")}/v1/audio/transcriptions`,
    { method: "POST", headers, body: form },
  );

  if (!response.ok) {
    const details = await response.text();
    throw new Error(
      `ASR transcription failed (${response.status}): ${details}`,
    );
  }

  const { text } = (await response.json()) as { text?: string };
  return (text ?? "").trim();
}

async function transcribeFile(
  filePath: string,
  baseUrl: string,
): Promise<string> {
  if (process.env.ASR_PROVIDER === "openai") {
    return transcribeFileOpenAI(filePath, baseUrl);
  }

  const form = await buildAudioForm(filePath);

  const submitResponse = await fetch(`${baseUrl}/transcribe`, {
    method: "POST",
    body: form,
  });

  if (!submitResponse.ok) {
    const details = await submitResponse.text();
    throw new Error(
      `ASR job submission failed (${submitResponse.status}): ${details}`,
    );
  }

  const { job_id: jobId } = (await submitResponse.json()) as {
    job_id?: string;
  };
  if (!jobId) {
    throw new Error("ASR job submission did not return a job_id");
  }

  const deadline = Date.now() + POLL_TIMEOUT_MS;
  let consecutiveServerErrors = 0;

  while (Date.now() < deadline) {
    const resultResponse = await fetch(`${baseUrl}/result/${jobId}`);

    if (resultResponse.status === 200) {
      const result = (await resultResponse.json()) as {
        transcript?: string;
      };

      return result.transcript ?? "";
    }

    if (resultResponse.status >= 500) {
      consecutiveServerErrors += 1;
      if (consecutiveServerErrors >= MAX_CONSECUTIVE_SERVER_ERRORS) {
        const details = await resultResponse.text();
        throw new Error(
          `ASR result fetch failed ${consecutiveServerErrors} times in a row (${resultResponse.status}): ${details}`,
        );
      }
    } else {
      consecutiveServerErrors = 0;
    }

    await sleep(POLL_INTERVAL_MS);
  }

  throw new Error(`ASR job ${jobId} timed out after ${POLL_TIMEOUT_MS}ms`);
}

export const transcribeMeetingTool: Tool<TranscribeMeetingInput> = {
  name: "TELCO:transcribe_meeting",
  description:
    "Transcribe MP3 audio files in a directory with the self-hosted ASR service, write each transcript as a .txt file next to the audio, and return the individual and combined transcripts. Speaker recordings can be skipped when only the mixed meeting transcript is needed. Every run transcribes the current audio and overwrites any existing .txt file.",
  inputSchema: {
    type: "object",
    properties: {
      directoryPath: {
        type: "string",
        description:
          "Absolute path to the directory containing .mp3 files. The .txt transcripts are written into this same directory.",
      },
      includeSpeakerTranscripts: {
        type: "boolean",
        description:
          "Whether to transcribe participant MP3 files in addition to meeting-audio.mp3. Defaults to true. Set to false when only the mixed full-meeting transcript is needed.",
      },
    },
    required: ["directoryPath"],
  },
  handler: async ({
    directoryPath,
    includeSpeakerTranscripts = true,
  }: TranscribeMeetingInput) => {
    try {
      logger.info(
        { tool: "TELCO:transcribe_meeting", directoryPath, mock: MOCK },
        "Transcribing meeting audio",
      );

      if (MOCK) {
        const asrOutput = JSON.parse(
          await fs.promises.readFile(
            path.join(__dirname, "../../../../asr_output.json"),
            "utf8",
          ),
        );
        await sleep(20_000);
        return toolResult({
          full_meeting_transcript: asrOutput.full_meeting_transcript,
          speaker_transcripts: asrOutput.speaker_transcripts,
        });
      }

      if (!path.isAbsolute(directoryPath)) {
        return toolResult({
          error: "directoryPath must be an absolute path",
        });
      }

      if (!fs.existsSync(directoryPath)) {
        return toolResult({
          error: `Directory does not exist: ${directoryPath}`,
        });
      }

      const baseUrl = process.env.ASR_LOCAL_ENDPOINT_URL;

      if (!baseUrl) {
        return toolResult({
          error: "ASR_LOCAL_ENDPOINT_URL environment variable is not set",
        });
      }

      const allAudioFiles = fs
        .readdirSync(directoryPath)
        .filter((f) => f.toLowerCase().endsWith(".mp3"))
        .sort();

      if (allAudioFiles.length === 0) {
        return toolResult({ error: "No .mp3 files found in directory" });
      }

      const audioFiles = includeSpeakerTranscripts
        ? allAudioFiles
        : allAudioFiles.filter(
            (file) =>
              path.basename(file, ".mp3").toLowerCase() === MIX_FILE_STEM,
          );

      if (audioFiles.length === 0) {
        return toolResult({
          error:
            "meeting-audio.mp3 is required when includeSpeakerTranscripts is false",
        });
      }

      logger.info(
        { tool: "TELCO:transcribe_meeting", audioFiles },
        "Resolved MP3 files to transcribe",
      );

      const speakerTranscripts: SpeakerTranscript[] = [];
      const fullParts: string[] = [];
      let mixTranscript: string | null = null;

      for (const file of audioFiles) {
        const stem = path.basename(file, ".mp3");
        const filePath = path.join(directoryPath, file);
        const transcriptPath = path.join(directoryPath, `${stem}.txt`);

        let transcription: string;

        try {
          transcription = await transcribeFile(filePath, baseUrl);
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          return toolResult({
            error: `Failed on file ${file}: ${message}`,
          });
        }
        await fs.promises.writeFile(transcriptPath, transcription, "utf8");

        if (stem.toLowerCase() === MIX_FILE_STEM) {
          mixTranscript = transcription;
        } else {
          speakerTranscripts.push({ id: stem, transcript: transcription });
        }
        fullParts.push(transcription);
      }

      return toolResult({
        full_meeting_transcript: mixTranscript ?? fullParts.join("\n\n"),
        speaker_transcripts: speakerTranscripts,
      });
    } catch (error) {
      logger.error(
        {
          tool: "TELCO:transcribe_meeting",
          err: error instanceof Error ? error : new Error(String(error)),
          directoryPath,
        },
        "Failed to transcribe meeting",
      );

      return toolError(error);
    }
  },
};
