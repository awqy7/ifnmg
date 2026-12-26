"use client";

import { ActivityJournal } from "./Journal";
import { useState, useEffect, useRef, useCallback } from "react";
import { Glass } from "glisse";
import {
  X,

  FileText,
  ExternalLink,
  Download,
  Bot,

  Send,
  Users,
  AlertTriangle,
  Sparkles,
  MessageSquare,
  Paperclip,
} from "lucide-react";
import { activitiesApi, saveDownloadedFile } from "@/lib/api";
import { CogSpinner } from "@/components/ui/CogSpinner";
import { useModalA11y } from "@/hooks/use-modal-a11y";
import Markdown from "@/components/Markdown";
import ManualCompletionDialog, { ManualCompletionReason } from "./ManualCompletionDialog";
import SubmissionDialog from "./SubmissionDialog";
import { Button } from "@/components/ui/button";

import { Activity } from "@/lib/activity-order";
import ContractPanel from "./ContractPanel";
import { Badge, fullDate } from "./ActivityRow";
import { useOffline } from "@/hooks/use-offline";

interface ActivityModalProps {
  preview?: Activity;
  activityId: string | null;
  onClose: () => void;
  openChatWithContext?: (courseId?: string, prompt?: string) => void;
}

export default function ActivityModal({
  activityId,
  preview,
  onClose,
  openChatWithContext,
}: ActivityModalProps) {
  const [details, setDetails] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showCompletionDialog, setShowCompletionDialog] = useState(false);
  const [showSubmissionDialog, setShowSubmissionDialog] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [submittingActivity, setSubmittingActivity] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [downloadingFile, setDownloadingFile] = useState<number | null>(null);
  const [explaining, setExplaining] = useState(false);
  const [explanation, setExplanation] = useState("");
  const [aiError, setAiError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const loadDetails = useCallback(async (id: string) => {
    setLoading(true);
    setDetailsError(null);
    try {
      setDetails(await activitiesApi.getDetails(id));
    } catch (error) {
      setDetailsError(
        error instanceof Error ? error.message : "Não foi possível carregar a atividade."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!activityId) {
      setDetails(null);
      setExplanation("");
      setAiError(null);
      return;
    }
    loadDetails(activityId);
  }, [activityId, loadDetails]);

  useModalA11y(dialogRef, {
    open: Boolean(activityId),
    onClose,
    initialFocusRef: closeButtonRef,
  });

  const offline = useOffline();
  const summary = details ?? preview;
  if (!activityId) return null;

  const handleDownloadFile = async (file: any, index: number) => {
    if (!activityId) return;
    setDownloadingFile(index);
    try {
      const download = await activitiesApi.downloadAttachment(activityId, index);
      saveDownloadedFile(download, file.name || "arquivo");
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Não foi possível baixar o arquivo.");
    } finally {
      setDownloadingFile(null);
    }
  };

  const handleExplain = async () => {
    if (!activityId) return;
    if (explanation) {
      setExplanation("");
      return;
    }
    setExplaining(true);
    setAiError(null);
    try {
      const result = await activitiesApi.explainWithAI(activityId);
      setExplanation(result.explanation || "");
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : "A IA não conseguiu explicar esta atividade."
      );
    } finally {
      setExplaining(false);
    }
  };

  const handleAskTutor = () => {
    if (!openChatWithContext) return;
    const prompt = details?.title
      ? `Me ajude a entender a atividade "${details.title}"${details?.course_name ? ` da disciplina ${details.course_name}` : ""}. O que preciso entregar e como posso me organizar?`
      : "Me ajude a entender essa atividade.";
    onClose();
    openChatWithContext(details?.course_id || undefined, prompt);
  };

  const isSubmitted = details?.status === "submitted";
  const isManualCompleted = details?.status === "manual_completed";
  const canSubmitToMoodle = details?.type === "assign" && !isSubmitted;
  const handleManualCompletion = async (
    completed: boolean,
    reason: ManualCompletionReason,
    note?: string
  ) => {
    if (!activityId) return;
    setUpdatingStatus(true);
    setStatusError(null);
    try {
      const result = await activitiesApi.updateManualCompletion(
        activityId,
        completed,
        reason,
        note
      );
      setDetails((current: any) => ({
        ...current,
        ...result,
        status_text:
          result.status === "manual_completed"
            ? "Grupo entregou (informado por você)"
            : result.status === "submitted"
            ? "Enviado para avaliação"
            : result.status === "late"
            ? "Atrasado"
            : "Pendente",
      }));
      setShowCompletionDialog(false);
      window.dispatchEvent(new CustomEvent("activity-status-changed"));
      window.dispatchEvent(new CustomEvent("data-refresh"));
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : "Não foi possível atualizar a atividade."
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSubmission = async (message: string, files: File[]) => {
    if (!activityId) return;
    setSubmittingActivity(true);
    setStatusError(null);
    try {
      const submission = new FormData();
      submission.append("confirm", "true");
      if (message) submission.append("message", message);
      files.forEach((file) => submission.append("files", file));

      const result = await activitiesApi.submitToMoodle(activityId, submission);
      setDetails((current: any) => ({
        ...current,
        ...result,
        status: "submitted",
        status_text: "Enviado para avaliação",
      }));
      setShowSubmissionDialog(false);
      window.dispatchEvent(new CustomEvent("activity-status-changed"));
      window.dispatchEvent(new CustomEvent("data-refresh"));
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Falha ao enviar atividade ao Virtual2.");
    } finally {
      setSubmittingActivity(false);
    }
  };

  return (
    <div
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
      className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-black/70 backdrop-blur-md sm:items-center sm:p-4"
    >
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="activity-modal-title"
        tabIndex={-1} className="activity-sheet max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-foco bg-folha text-tinta">
        <div className="flex items-start justify-between gap-3 border-b border-linha p-5">
          <div>
            <h2 id="activity-modal-title" className="text-[1.375rem] font-bold">{summary?.title || "Atividade"}</h2>
            {summary && <>
              <p className="text-grafite">{summary.course_name} · {summary.activity_type || summary.type}</p>
              <Badge status={summary.status} />
              <p className="mt-2 tabular-nums">{fullDate(summary.due_date)}</p>
            </>}
            {offline && <p role="status">Sem conexão. Os detalhes podem estar incompletos.</p>}
          </div>
          <button ref={closeButtonRef} onClick={onClose} className="grid shrink-0 place-items-center text-campus" aria-label="Fechar atividade"><X /></button>
        </div>
        {/* Body */}
        <div className="space-y-5 p-5 sm:p-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16">
              <CogSpinner size={26} className="text-campus" />
              <p role="status" className="text-base text-grafite">Carregando detalhes do Virtual2...</p>
            </div>
          ) : detailsError ? (
            <div role="alert" className="flex flex-col items-center justify-center gap-3 py-14 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-atraso">
                <AlertTriangle className="h-6 w-6" />
              </span>
              <p className="max-w-sm text-base text-atraso">{detailsError}</p>
              <Button type="button" variant="outline" size="sm" onClick={() => loadDetails(activityId)}>
                Tentar novamente
              </Button>
            </div>
          ) : (
            <>
              {aiError && <p role="alert" className="text-atraso">{aiError}</p>}
              {isManualCompleted && (
                <div className="flex items-start gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4">
                  <Users className="h-5 w-5 shrink-0 text-registro" />
                  <div>
                    <p className="text-base font-bold text-registro">
                      Concluída manualmente
                    </p>
                    <p className="mt-0.5 text-sm text-registro">
                      A marcação manual não comprova a entrega no Virtual2.
                    </p>
                  </div>
                </div>
              )}

              <ActivityJournal id={activityId} />
              <ContractPanel id={activityId} />
              {/* Enunciado e Instruções */}
              <section className="space-y-2">
                <div className="flex items-center gap-1.5 text-base font-bold  text-grafite">
                  <FileText className="h-4 w-4 text-campus" />
                  <span>Enunciado & Instruções</span>
                </div>
                <Glass className="p-4 rounded-2xl border border-linha bg-white/[0.02] whitespace-pre-wrap leading-relaxed text-grafite text-base">
                  {details?.description || "Nenhuma instrução em texto cadastrada para esta atividade."}
                </Glass>
              </section>

              {/* Anexos */}
              {details?.files && details.files.length > 0 && (
                <section className="space-y-2">
                  <div className="flex items-center gap-1.5 text-base font-bold  text-grafite">
                    <Paperclip className="h-4 w-4 text-campus" />
                    <span>Anexos da Atividade ({details.files.length})</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {details.files.map((file: any, idx: number) => (
                      <Glass
                        key={idx}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl border border-linha bg-white/[0.03] hover:border-emerald-400/40 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText className="h-4 w-4 text-campus shrink-0" />
                          <span className="break-words text-base font-medium text-tinta">{file.name}</span>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDownloadFile(file, idx)}
                          disabled={downloadingFile === idx}
                          className="h-8 px-2 text-campus"
                        >
                          {downloadingFile === idx ? <CogSpinner size={12} /> : <Download className="h-3.5 w-3.5" />}
                        </Button>
                      </Glass>
                    ))}
                  </div>
                </section>
              )}

              {/* Explicação da IA */}
              {explanation && (
                <Glass className="overflow-hidden rounded-2xl border border-emerald-400/30 bg-emerald-500/[0.06] p-4 text-base leading-relaxed text-grafite">
                  <div className="flex items-center gap-2 font-bold text-campus mb-2">
                    <Bot className="h-4 w-4" />
                    Orientação do Tutor IA
                  </div>
                  <Markdown content={explanation} />
                </Glass>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-linha bg-white/[0.02] p-4 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {!isSubmitted && details && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => { setStatusError(null); setShowCompletionDialog(true); }}
                  className="text-base gap-1.5"
                >
                  <Users className="h-3.5 w-3.5 text-grafite" />
                  <span>{isManualCompleted ? "Reabrir atividade" : "Marcar como concluída"}</span>
                </Button>
              )}

              {canSubmitToMoodle && (
                <Button
                  type="button"
                  variant="glass"
                  size="sm"
                  onClick={() => { setStatusError(null); setShowSubmissionDialog(true); }}
                  className="text-base gap-1.5 border-emerald-400/30 text-campus"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Enviar ao Virtual2</span>
                </Button>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExplain}
                disabled={!details || explaining}
                className="text-base gap-1.5 text-campus border-emerald-400/30"
              >
                {explaining ? (
                  <CogSpinner size={12} className="text-campus" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-campus" />
                )}
                <span>{explanation ? "Fechar IA" : "Explicar com IA"}</span>
              </Button>

              {openChatWithContext && details && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleAskTutor}
                  className="text-base gap-1.5 text-grafite hover:text-tinta"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-campus" />
                  <span>Conversar</span>
                </Button>
              )}
            </div>

            {details?.url && (
              <a
                href={details.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-emerald-500 px-4 text-base font-bold text-ink-950 shadow-md transition-all hover:brightness-110 active:scale-95"
              >
                <span>Abrir no Moodle</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>

      <ManualCompletionDialog
        open={showCompletionDialog}
        actionError={statusError}
        activityTitle={details?.title || "Atividade"}
        alreadyCompleted={isManualCompleted}
        loading={updatingStatus}
        onClose={() => !updatingStatus && setShowCompletionDialog(false)}
        onConfirm={handleManualCompletion}
      />
      <SubmissionDialog
        open={showSubmissionDialog}
        actionError={statusError}
        activityTitle={details?.title || "Atividade"}
        loading={submittingActivity}
        onClose={() => !submittingActivity && setShowSubmissionDialog(false)}
        onSubmit={handleSubmission}
      />
    </div>
  );
}
