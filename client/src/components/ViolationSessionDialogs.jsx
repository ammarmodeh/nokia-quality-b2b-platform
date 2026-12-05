import { lazy, Suspense, useRef } from "react";

// Dialogs load on first open, so the dashboard doesn't download them (or the spreadsheet library) up front.
const AddSessionDialog = lazy(() => import("./AddSessionDialog"));
const ReportAbsenceDialog = lazy(() => import("./ResportAbsenseDialog"));
const TaskDetailsDialog = lazy(() => import("./TaskDetailsDialog").then((m) => ({ default: m.TaskDetailsDialog })));
const ViewSessionsDialog = lazy(() => import("./ViewSessionsDialog"));
const ViolationEvaluationDialog = lazy(() => import("./ViolationEvaluationDialog"));

// Mounted from the first open onward, so closing still animates.
const useOpened = (flags) => {
  const seen = useRef({});
  for (const [k, v] of Object.entries(flags)) if (v) seen.current[k] = true;
  return seen.current;
};


const SessionDialogs = ({
  open,
  onClose,
  selectedTeamTasks,
  selectedTeam,
  addSessionDialogOpen,
  onAddSessionDialogClose,
  onSaveSession,
  selectedTeamForSession,
  viewSessionsDialogOpen,
  onViewSessionsDialogClose,
  selectedTeamSessions,
  onEditSession,
  onDeleteSession,
  reportAbsenceDialogOpen,
  onReportAbsenceClose,
  onReportAbsence,
  selectedTeamForAbsence,
  violationDialogOpen,
  onViolationDialogClose,
  onTaskUpdated,
}) => {
  const opened = useOpened({ details: open, add: addSessionDialogOpen, view: viewSessionsDialogOpen, absence: reportAbsenceDialogOpen, evaluation: violationDialogOpen });
  return (
    <Suspense fallback={null}>
      {opened.details && <TaskDetailsDialog
        open={open}
        onClose={onClose}
        tasks={selectedTeamTasks}
        teamName={selectedTeam}
        onTaskUpdated={onTaskUpdated}
      />}

      {opened.add && <AddSessionDialog
        open={addSessionDialogOpen}
        onClose={onAddSessionDialogClose}
        onSave={onSaveSession}
        teamName={selectedTeamForSession}
      />}

      {opened.view && <ViewSessionsDialog
        open={viewSessionsDialogOpen}
        onClose={onViewSessionsDialogClose}
        sessions={selectedTeamSessions}
        onEditSession={onEditSession}
        onDeleteSession={onDeleteSession}
        teamName={selectedTeam || selectedTeamForSession}
      />}

      {opened.absence && <ReportAbsenceDialog
        open={reportAbsenceDialogOpen}
        onClose={onReportAbsenceClose}
        onSave={onReportAbsence}
        teamName={selectedTeamForAbsence}
      />}

      {opened.evaluation && <ViolationEvaluationDialog
        open={violationDialogOpen}
        onClose={onViolationDialogClose}
      />}
    </Suspense>
  );
};

export default SessionDialogs;