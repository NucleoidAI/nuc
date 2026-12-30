import AuditTrailWidget from "../widgets/AuditTrailWidget/AuditTrailWidget";
import { Box } from "@mui/material";
import Page from "../components/Page/Page";

function AuditTrail() {
  return (
    <>
      <Page name="Audit Trail" />
      <Box sx={{ px: 2, pb: 2 }}>
        <AuditTrailWidget />
      </Box>
    </>
  );
}

export default AuditTrail;
