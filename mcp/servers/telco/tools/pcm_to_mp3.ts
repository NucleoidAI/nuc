import { PcmToMp3Input, Tool } from "./types";
import { toolError, toolResult } from "./meeting_result";

import fs from "fs";
import logger from "../../../logger/logger.js";
import path from "path";
import { spawn } from "child_process";

const SAMPLE_RATE_KHZ = "32";
const OUTPUT_SAMPLE_RATE_KHZ = "16";
const BIT_DEPTH = "16";
const BITRATE_KBPS = process.env.MP3_BITRATE_KBPS || "64";
const LAME_BIN = process.env.LAME_BIN || "lame";

function encodeMp3(inputPath: string, outputPath: string): Promise<void> {
  const tempPath = `${outputPath}.part`;

  return new Promise((resolve, reject) => {
    const child = spawn(
      LAME_BIN,
      [
        "-r",
        "-s",
        SAMPLE_RATE_KHZ,
        "--bitwidth",
        BIT_DEPTH,
        "--signed",
        "--little-endian",
        "-m",
        "m",
        "--resample",
        OUTPUT_SAMPLE_RATE_KHZ,
        "-b",
        BITRATE_KBPS,
        "--quiet",
        inputPath,
        tempPath,
      ],
      { stdio: ["ignore", "ignore", "pipe"] },
    );

    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", (err: NodeJS.ErrnoException) => {
      fs.rmSync(tempPath, { force: true });
      reject(
        err.code === "ENOENT"
          ? new Error(`MP3 encoder '${LAME_BIN}' is not installed`)
          : err,
      );
    });

    child.on("close", (code) => {
      if (code !== 0) {
        fs.rmSync(tempPath, { force: true });
        reject(
          new Error(`lame exited with code ${code}: ${stderr.trim()}`),
        );
        return;
      }
      try {
        fs.renameSync(tempPath, outputPath);
        resolve();
      } catch (err) {
        reject(err);
      }
    });
  });
}

export const pcmToMp3Tool: Tool<PcmToMp3Input> = {
  name: "TELCO:pcm_to_mp3",
  description:
    "Convert all PCM audio files (.pcm) in a directory to MP3 format",
  inputSchema: {
    type: "object",
    properties: {
      directoryPath: {
        type: "string",
        description: "Absolute path to the directory containing .pcm files.",
      },
    },
    required: ["directoryPath"],
  },
  handler: async ({ directoryPath }: PcmToMp3Input) => {
    try {
      logger.info(
        { tool: "TELCO:pcm_to_mp3", directoryPath },
        "Converting PCM files to MP3",
      );

      if (!path.isAbsolute(directoryPath)) {
        return toolResult({
          success: false,
          error: "directoryPath must be an absolute path",
        });
      }

      if (!fs.existsSync(directoryPath)) {
        return toolResult({
          success: false,
          error: `Directory does not exist: ${directoryPath}`,
        });
      }

      if (!fs.statSync(directoryPath).isDirectory()) {
        return toolResult({
          success: false,
          error: "directoryPath must point to a directory",
        });
      }

      const pcmFiles = fs
        .readdirSync(directoryPath)
        .filter((f) => f.toLowerCase().endsWith(".pcm"));

      if (pcmFiles.length === 0) {
        return toolResult({
          success: true,
          converted: [],
          message: "No .pcm files found in directory",
        });
      }

      const converted: string[] = [];
      const errors: { file: string; error: string }[] = [];

      await Promise.all(
        pcmFiles.map(async (file) => {
          const inputPath = path.join(directoryPath, file);
          const outputPath = path.join(
            directoryPath,
            file.replace(/\.pcm$/i, ".mp3"),
          );

          try {
            await encodeMp3(inputPath, outputPath);
            converted.push(outputPath);
          } catch (err) {
            errors.push({
              file,
              error: err instanceof Error ? err.message : String(err),
            });
          }
        }),
      );

      converted.sort();

      logger.info(
        {
          tool: "TELCO:pcm_to_mp3",
          totalFound: pcmFiles.length,
          totalConverted: converted.length,
          errors: errors.length > 0 ? errors : undefined,
        },
        "PCM conversion finished",
      );

      return toolResult({
        success: errors.length === 0,
        converted,
        errors: errors.length > 0 ? errors : undefined,
        totalFound: pcmFiles.length,
        totalConverted: converted.length,
      });
    } catch (error) {
      logger.error(
        {
          tool: "TELCO:pcm_to_mp3",
          err: error instanceof Error ? error : new Error(String(error)),
          directoryPath,
        },
        "Failed to convert PCM files",
      );

      return toolError(error);
    }
  },
};
