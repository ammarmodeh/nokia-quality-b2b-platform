import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Box, Button, IconButton, Tooltip, Typography } from "@mui/material";
import { FaWhatsapp } from "react-icons/fa";
import { toast } from "sonner";
import { format } from "date-fns";
import Sheet from "../../components/ui/Sheet";
import Badge from "../../components/ui/Badge";
import ErrorState from "../../components/ui/ErrorState";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import SegmentedControl from "../../components/ui/SegmentedControl";
import TicketPanel from "./TicketPanel";
import { errMsg, maintenanceApi, monthLabel } from "./maintenanceApi";

const fmt = (d) => (d ? format(new Date(d), "d MMM yyyy") : null);
const fmtDateTime = (d) => (d ? format(new Date(d), "d MMM yyyy, HH:mm") : null);

const formatDuration = (start, end) => {
  if (!start || !end) return "—";
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  if (isNaN(s) || isNaN(e)) return "—";
  const diffMs = e - s;
  const isNegative = diffMs < 0;
  const absMs = Math.abs(diffMs);
  const totalMins = Math.round(absMs / 60000);
  const days = Math.floor(totalMins / 1440);
  const hours = Math.floor((totalMins % 1440) / 60);
  const mins = totalMins % 60;

  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0 || days > 0) parts.push(`${hours}h`);
  parts.push(`${mins}m`);

  const text = parts.join(" ");
  return isNegative ? `-${text}` : text;
};

const Detail = ({ label, children }) => (
  <Box sx={{ display: "grid", gridTemplateColumns: "150px 1fr", gap: 1, py: 0.75, fontSize: 13, borderBottom: "1px solid var(--border)" }}>
    <Typography sx={{ fontSize: 12.5, color: "var(--text-secondary)" }}>{label}</Typography>
    <Box sx={{ color: "var(--text)", minWidth: 0, wordBreak: "break-word" }}>{children || "—"}</Box>
  </Box>
);

export const formatMaintenanceTaskWhatsApp = (t) => {
  if (!t) return "";

  const repToCreate = formatDuration(t.faultDate, t.creationDate || t.createdAt);
  const repToClose = formatDuration(t.faultDate, t.dueDate);
  const createToClose = formatDuration(t.creationDate || t.createdAt, t.dueDate);
  const closeToInterview = formatDuration(t.dueDate, t.interviewDate);

  const lines = [
    `*🔧 DVOC MAINTENANCE TASK*`,
    `📌 *SLID:* ${t.slid || "—"}`,
    t.taskNumber ? `🔢 *Task #:* ${t.taskNumber}` : null,
    t.ticketNumber ? `🎫 *Fault Ticket:* ${t.ticketNumber}` : null,
    `🏷️ *Status:* ${t.status || "Todo"} | *Priority:* ${t.priority || "Medium"}`,
    ``,
    `*━━━ 👤 CUSTOMER ━━━*`,
    t.customerName ? `👤 *Name:* ${t.customerName}` : null,
    t.contactNumber ? `📱 *Contact:* ${t.contactNumber}` : null,
    (t.governorate || t.district) ? `📍 *Location:* ${[t.governorate, t.district].filter(Boolean).join(" · ")}` : null,
    t.customerComplaint ? `💬 *Complaint:*\n${t.customerComplaint}` : null,
    ``,
    `*━━━ 👥 TEAM & TECHNICAL ━━━*`,
    t.team?.teamName ? `🚛 *Team:* ${t.team.teamName}` : null,
    t.team?.company ? `🏢 *Company:* ${t.team.company}` : null,
    t.fiberCategory ? `🌐 *Fiber Category:* ${t.fiberCategory}` : null,
    t.resolvedAfterVisit && t.resolvedAfterVisit !== "Not specified" ? `✅ *Resolved After Visit:* ${t.resolvedAfterVisit}` : null,
    t.rootCause ? `🎯 *Root Cause:* ${t.rootCause}` : null,
    t.faultCode ? `⚠️ *Fault Code:* ${t.faultCode}` : null,
    t.teamFeedback ? `📝 *Team Feedback:*\n${t.teamFeedback}` : null,
    ``,
    `*━━━ ⏱️ TIME DIFFERENCES ━━━*`,
    `⏱️ *Reporting → Creation:* ${repToCreate}`,
    `⏱️ *Reporting → Close:* ${repToClose}`,
    `⏱️ *Creation → Close:* ${createToClose}`,
    `⏱️ *Close → Interview:* ${closeToInterview}`,
    ``,
    t.customerFeedback ? `*━━━ 💬 CUSTOMER FEEDBACK ━━━*\n${t.customerFeedback}` : null,
  ];

  return lines.filter((l) => l !== null).join("\n").replace(/\n{3,}/g, "\n\n").trim();
};

/** Maintenance task details, its processing log and audit history. */
const MaintenanceTaskSheet = ({ taskId, onClose, onEdit, onChanged, initialTab = "details" }) => {
  const isAdmin = useSelector((s) => s?.auth?.user?.role) === "Admin";
  const [task, setTask] = useState(null);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState(initialTab);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!taskId) return;
    maintenanceApi.tasks.get(taskId).then((t) => { setTask(t); setError(null); }).catch((e) => setError(errMsg(e, "Couldn't load the task")));
  }, [taskId]);
  useEffect(() => {
    setTask(null);
    setTab(initialTab);
    load();
  }, [load, initialTab]);

  const changed = () => {
    load();
    onChanged?.();
  };

  const handleCopyWhatsApp = () => {
    const text = formatMaintenanceTaskWhatsApp(task);
    if (!text) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    toast.success("WhatsApp format copied to clipboard");
  };

  return (
    <Sheet
      open={Boolean(taskId)}
      onClose={onClose}
      width={620}
      title={task ? `${task.taskNumber} · ${task.slid}` : "Maintenance task"}
      description={task ? [task.customerName, task.team?.teamName].filter(Boolean).join(" · ") : undefined}
      actions={
        task && (
          <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
            <Tooltip title="Copy WhatsApp format">
              <IconButton
                size="small"
                onClick={handleCopyWhatsApp}
                aria-label="Copy WhatsApp format"
                sx={{
                  color: "#25D366",
                  "&:hover": { bgcolor: "rgba(37, 211, 102, 0.12)" },
                }}
              >
                <FaWhatsapp size={18} />
              </IconButton>
            </Tooltip>
            {isAdmin && <Button variant="text" color="error" onClick={() => setDeleting(true)}>Delete</Button>}
            <Button variant="outlined" onClick={() => onEdit(task)}>Edit</Button>
          </Box>
        )
      }
    >
      {error && <ErrorState message={error} onRetry={load} />}
      {task && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
            {task.resolvedAfterVisit && task.resolvedAfterVisit !== "Not specified" && (
              <Badge tone={task.resolvedAfterVisit === "Yes" ? "success" : "danger"}>Resolved: {task.resolvedAfterVisit}</Badge>
            )}
            {task.ncf && <Badge tone="warning">NCF</Badge>}
            {task.hcResponsibility && <Badge tone="danger">HC</Badge>}
            <Box sx={{ flex: 1 }} />
            <SegmentedControl size="sm" ariaLabel="Task view" value={tab} onChange={setTab} options={[{ value: "details", label: "Details" }, { value: "processing", label: `Processing${task.ticketCount ? ` · ${task.ticketCount}` : ""}` }, { value: "history", label: "History" }]} />
          </Box>

          {tab === "details" && (
            <Box>
                    <Detail label="SLID">{task.slid}</Detail>
                    <Detail label="Fault ticket">{task.ticketNumber}</Detail>
                    <Detail label="Customer">{[task.customerName, task.contactNumber].filter(Boolean).join(" · ")}</Detail>
                    <Detail label="Location">{[task.governorate, task.district].filter(Boolean).join(" · ")}</Detail>
                    {task.customerComplaint && (
                      <Detail label="Customer complaint">
                        <span dir="auto" style={{ whiteSpace: "pre-wrap" }}>{task.customerComplaint}</span>
                      </Detail>
                    )}
                    <Detail label="Fiber category">
                      {task.fiberCategory ? (
                        <Badge tone={task.fiberCategory === "FTTHW" ? "success" : "warning"}>
                          {task.fiberCategory === "FTTHW" ? "Fiber is working (FTTHW)" : task.fiberCategory === "FTTHN" ? "Fiber not working (FTTHN)" : task.fiberCategory}
                        </Badge>
                      ) : (
                        "Not specified"
                      )}
                    </Detail>
                    {task.teamFeedback && (
                      <Detail label="Team feedback">
                        <span dir="auto" style={{ whiteSpace: "pre-wrap" }}>{task.teamFeedback}</span>
                      </Detail>
                    )}
                    <Detail label="Team">{task.team ? `${task.team.teamName}${task.team.status === "Inactive" ? " (inactive)" : ""}` : null}</Detail>
                    <Detail label="Survey month">{task.surveySample ? `${monthLabel(task.surveySample.year, task.surveySample.month)} · ${task.surveySample.sampleSize} samples` : null}</Detail>
                    <Detail label="Score">{task.evaluationScore ?? null}</Detail>
                    <Detail label="Fault type">{task.faultType}</Detail>
                    <Detail label="Reporting date">{fmtDateTime(task.faultDate)}</Detail>
                    <Detail label="Creation date">{fmtDateTime(task.creationDate || task.createdAt)}</Detail>
                    <Detail label="Clearance date">{fmtDateTime(task.dueDate)}</Detail>
                    <Detail label="Interview date">{fmtDateTime(task.interviewDate)}</Detail>

                    <Box sx={{ my: 1.5, p: 1.5, borderRadius: "8px", border: "1px solid var(--border)", backgroundColor: "rgba(0, 0, 0, 0.02)" }}>
                      <Typography sx={{ fontSize: 11.5, fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.5px", mb: 1 }}>
                        Time differences
                      </Typography>
                      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(4, 1fr)" }, gap: 1 }}>
                        <Box sx={{ p: 1, backgroundColor: "var(--surface, #fff)", borderRadius: "6px", border: "1px solid var(--border)" }}>
                          <Typography sx={{ fontSize: 11, color: "var(--text-muted)" }}>Reporting → Creation</Typography>
                          <Typography sx={{ fontSize: 13, fontWeight: 600, color: "var(--text)", mt: 0.25 }}>
                            {formatDuration(task.faultDate, task.creationDate || task.createdAt)}
                          </Typography>
                        </Box>
                        <Box sx={{ p: 1, backgroundColor: "var(--surface, #fff)", borderRadius: "6px", border: "1px solid var(--border)" }}>
                          <Typography sx={{ fontSize: 11, color: "var(--text-muted)" }}>Reporting → Close</Typography>
                          <Typography sx={{ fontSize: 13, fontWeight: 600, color: "var(--text)", mt: 0.25 }}>
                            {formatDuration(task.faultDate, task.dueDate)}
                          </Typography>
                        </Box>
                        <Box sx={{ p: 1, backgroundColor: "var(--surface, #fff)", borderRadius: "6px", border: "1px solid var(--border)" }}>
                          <Typography sx={{ fontSize: 11, color: "var(--text-muted)" }}>Creation → Close</Typography>
                          <Typography sx={{ fontSize: 13, fontWeight: 600, color: "var(--text)", mt: 0.25 }}>
                            {formatDuration(task.creationDate || task.createdAt, task.dueDate)}
                          </Typography>
                        </Box>
                        <Box sx={{ p: 1, backgroundColor: "var(--surface, #fff)", borderRadius: "6px", border: "1px solid var(--border)" }}>
                          <Typography sx={{ fontSize: 11, color: "var(--text-muted)" }}>Close → Interview</Typography>
                          <Typography sx={{ fontSize: 13, fontWeight: 600, color: "var(--text)", mt: 0.25 }}>
                            {formatDuration(task.dueDate, task.interviewDate)}
                          </Typography>
                        </Box>
                      </Box>
                    </Box>

                    <Detail label="Resolved after visit">
                      {task.resolvedAfterVisit && task.resolvedAfterVisit !== "Not specified" ? (
                        <Badge tone={task.resolvedAfterVisit === "Yes" ? "success" : "danger"}>{task.resolvedAfterVisit}</Badge>
                      ) : (
                        "Not specified"
                      )}
                    </Detail>
                    <Detail label="Customer needs follow-up">
                      {task.customerFollowUp ? <Badge tone={task.customerFollowUp === "Yes" ? "warning" : "neutral"}>{task.customerFollowUp}</Badge> : "Not recorded"}
                    </Detail>
                    <Detail label="NCF">
                      {task.ncf ? <Badge tone="warning">NCF (New connection fault)</Badge> : "No"}
                    </Detail>
                    <Detail label="HC responsibility">
                      {task.hcResponsibility ? <Badge tone="danger">Yes</Badge> : "No"}
                    </Detail>
                    {task.installationDate && <Detail label="Installation date">{fmtDateTime(task.installationDate)}</Detail>}
                    <Detail label="Assigned">{(task.assignedTo || []).map((u) => u.name).join(", ")}</Detail>
                    {task.customerFeedback && <Detail label="Customer feedback"><span dir="auto" style={{ whiteSpace: "pre-wrap" }}>{task.customerFeedback}</span></Detail>}
                    {task.rca?.length > 0 && (
                      <Detail label="Root cause">
                        {task.rca.map((r, i) => (
                          <Box key={i} sx={{ fontSize: 12.5, py: 0.25 }}>
                            {[r.reason, r.subReason, r.rootCause].filter(Boolean).join(" › ") || "—"}{r.responsible ? ` · owner ${r.responsible}` : ""} · accountable {r.teamAccountability}
                          </Box>
                        ))}
                      </Detail>
                    )}
                    {task.notes && <Detail label="Notes"><span dir="auto" style={{ whiteSpace: "pre-wrap" }}>{task.notes}</span></Detail>}
                    <Detail label="Created">{`${fmt(task.createdAt)}${task.createdBy?.name ? ` by ${task.createdBy.name}` : ""}`}</Detail>
                    {task.closedAt && <Detail label="Closed">{fmt(task.closedAt)}</Detail>}
                  </Box>
                )}
                {tab === "processing" && <TicketPanel task={task} onChanged={changed} />}
                {tab === "history" && (
                  <Box>
                    {task.history?.length ? task.history.map((h) => (
                      <Box key={h._id} sx={{ py: 0.75, borderBottom: "1px solid var(--border)" }}>
                        <Typography sx={{ fontSize: 12, color: "var(--text-muted)" }}>{format(new Date(h.createdAt), "d MMM yyyy, HH:mm")} · {h.userName || "Someone"}</Typography>
                        <Typography sx={{ fontSize: 13 }}>{h.summary || h.action}</Typography>
                        {h.changes && Object.entries(h.changes).map(([k, c]) => (
                          <Typography key={k} sx={{ fontSize: 12, color: "var(--text-secondary)" }}>
                            {k}: {String(c.from ?? "—").slice(0, 60)} → {String(c.to ?? "—").slice(0, 60)}
                          </Typography>
                        ))}
                      </Box>
                    )) : <Typography sx={{ fontSize: 12.5, color: "var(--text-muted)" }}>No changes recorded.</Typography>}
                  </Box>
                )}
              </Box>
            )}
            <ConfirmDialog
              open={deleting}
              danger
              title={`Delete ${task?.taskNumber}?`}
              description={`This also deletes its ${task?.ticketCount || 0} processing step(s). The deletion is kept in the audit log.`}
              confirmLabel="Delete task"
              loading={busy}
              onClose={() => setDeleting(false)}
              onConfirm={async () => {
                setBusy(true);
                try {
                  await maintenanceApi.tasks.remove(task._id);
                  toast.success(`${task.taskNumber} deleted`);
                  setDeleting(false);
                  onChanged?.();
                  onClose();
                } catch (e) {
                  toast.error(errMsg(e, "Couldn't delete the task"));
                } finally {
                  setBusy(false);
                }
              }}
            />
          </Sheet>
        );
};

export default MaintenanceTaskSheet;
