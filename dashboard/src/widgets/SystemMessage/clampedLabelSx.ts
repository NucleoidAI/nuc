const CLAMP_LINES = 2;

const clampedLabelSx = {
  textTransform: "none",
  whiteSpace: "normal",
  wordBreak: "break-word",
  height: "auto",
  lineHeight: 1.5,
  py: 0.5,
  my: 0.2,
  display: "-webkit-box",
  WebkitBoxOrient: "vertical",
  WebkitLineClamp: CLAMP_LINES,
  overflow: "hidden",
};

export default clampedLabelSx;
