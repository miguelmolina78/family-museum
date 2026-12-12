"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Crown,
  Users,
  LinkSimple,
  Copy,
  Check,
  WhatsappLogo,
  Trash,
  CheckCircle,
  XCircle,
  ShieldCheck,
  UserPlus,
} from "@phosphor-icons/react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyContext";
import type {
  FamilyAccessRequest,
  FamilyInvite,
  FamilyMember,
} from "@/types/database";

function generateInviteCode(familyName: string): string {
  const prefix = familyName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .slice(0, 6);
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix || "MUSEU"}-${random}`;
}

export default function MembrosPage() {
  const { context, refreshFamily } = useFamily();
  const isOwner = context?.role === "owner";

  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [requests, setRequests] = useState<FamilyAccessRequest[]>([]);
  const [invites, setInvites] = useState<FamilyInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Create invite form
  const [inviteRole, setInviteRole] = useState<"contributor" | "owner">(
    "contributor"
  );
  const [inviteMaxUses, setInviteMaxUses] = useState<string>("1");
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Privacy toggle
  const [allowRequests, setAllowRequests] = useState(
    context?.family.allow_access_requests ?? true
  );
  const [savingPrivacy, setSavingPrivacy] = useState(false);

  const loadData = useCallback(async () => {
    if (!context) return;
    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const membersPromise = supabase
        .from("family_members")
        .select("*")
        .eq("family_id", context.family.id)
        .order("created_at", { ascending: true });

      if (context.role === "owner") {
        const [membersRes, reqRes, invRes] = await Promise.all([
          membersPromise,
          supabase
            .from("family_access_requests")
            .select("*")
            .eq("family_id", context.family.id)
            .eq("status", "pending")
            .order("created_at", { ascending: false }),
          supabase
            .from("family_invites")
            .select("*")
            .eq("family_id", context.family.id)
            .eq("active", true)
            .order("created_at", { ascending: false }),
        ]);

        setMembers((membersRes.data ?? []) as FamilyMember[]);
        setRequests((reqRes.data ?? []) as FamilyAccessRequest[]);
        setInvites((invRes.data ?? []) as FamilyInvite[]);
      } else {
        const membersRes = await membersPromise;
        setMembers((membersRes.data ?? []) as FamilyMember[]);
        setRequests([]);
        setInvites([]);
      }

      setAllowRequests(context.family.allow_access_requests ?? true);
    } finally {
      setLoading(false);
    }
  }, [context]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function getInviteUrl(code: string): string {
    if (typeof window === "undefined") return `/convite/${code}`;
    return `${window.location.origin}/convite/${code}`;
  }

  async function handleCopyInvite(invite: FamilyInvite) {
    const url = getInviteUrl(invite.code);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(invite.id);
      setTimeout(() => setCopiedId(null), 2500);
    } catch {
      setFeedback(`Link do convite: ${url}`);
    }
  }

  function openWhatsAppShare(invite: FamilyInvite) {
    if (!context) return;
    const url = getInviteUrl(invite.code);
    const roleLabel =
      invite.role === "owner" ? "Responsável" : "Membro da Família";
    const text = `Olá! Estou te convidando como ${roleLabel} para participar do nosso acervo privado "${context.family.name}" no Family Museum. Acesse pelo link: ${url}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  async function handleCreateInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!context) return;

    setCreatingInvite(true);
    setError(null);
    setFeedback(null);

    try {
      const supabase = createClient();
      const code = generateInviteCode(context.family.name);
      const maxUsesValue =
        inviteMaxUses === "unlimited" ? null : Number(inviteMaxUses);

      const { error: insertErr } = await supabase
        .from("family_invites")
        .insert({
          family_id: context.family.id,
          code,
          role: inviteRole,
          created_by: context.userId,
          max_uses: maxUsesValue,
          active: true,
        });

      if (insertErr) throw insertErr;

      setFeedback("Link de convite criado! Copie ou envie pelo WhatsApp.");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao gerar link de convite."
      );
    } finally {
      setCreatingInvite(false);
    }
  }

  async function handleDeactivateInvite(inviteId: string) {
    const supabase = createClient();
    await supabase
      .from("family_invites")
      .update({ active: false })
      .eq("id", inviteId);
    await loadData();
  }

  async function handleReviewRequest(
    requestId: string,
    approve: boolean,
    assignedRole: "contributor" | "owner" = "contributor"
  ) {
    setError(null);
    setFeedback(null);

    const supabase = createClient();
    const { error: rpcErr } = await supabase.rpc("review_access_request", {
      request_id: requestId,
      approve,
      assigned_role: assignedRole,
    });

    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }

    setFeedback(
      approve
        ? "Solicitação aprovada! O novo membro já tem acesso ao museu."
        : "Solicitação recusada."
    );
    await loadData();
  }

  async function handleToggleOwner(member: FamilyMember) {
    if (!context) return;
    setError(null);
    setFeedback(null);

    const nextRole = member.role === "owner" ? "contributor" : "owner";
    const supabase = createClient();
    const { error: rpcErr } = await supabase.rpc("update_member_role", {
      target_family_id: context.family.id,
      target_user_id: member.user_id,
      new_role: nextRole,
    });

    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }

    setFeedback(
      nextRole === "owner"
        ? `${member.display_name || "Membro"} agora também é Responsável pelo museu.`
        : `${member.display_name || "Membro"} alterado para Membro da Família.`
    );
    await loadData();
    await refreshFamily(context.family.id);
  }

  async function handleRemoveMember(member: FamilyMember) {
    if (!context) return;
    const confirmed = window.confirm(
      `Remover ${member.display_name || "este membro"} do museu?`
    );
    if (!confirmed) return;

    setError(null);
    const supabase = createClient();
    const { error: rpcErr } = await supabase.rpc("remove_family_member", {
      target_family_id: context.family.id,
      target_user_id: member.user_id,
    });

    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }

    await loadData();
  }

  async function handleTogglePrivacy() {
    if (!context || !isOwner) return;
    setSavingPrivacy(true);
    setError(null);
    const nextValue = !allowRequests;
    const supabase = createClient();
    const { error: updateErr } = await supabase
      .from("families")
      .update({ allow_access_requests: nextValue })
      .eq("id", context.family.id);

    if (updateErr) {
      setError(updateErr.message);
    } else {
      setAllowRequests(nextValue);
      await refreshFamily(context.family.id);
    }
    setSavingPrivacy(false);
  }

  if (!context) return null;

  return (
    <div className="max-w-4xl mx-auto space-y-7">
      <header className="space-y-1">
        <h1 className="text-3xl font-semibold text-on-surface">
          Membros da Família
        </h1>
        <p className="text-base text-on-surface-muted">
          Quem tem acesso ao acervo privado{" "}
          <strong className="text-on-surface">{context.family.name}</strong>.
        </p>
      </header>

      {error && (
        <div className="rounded-[14px] bg-recording/10 border border-recording/30 px-4 py-3 text-base font-bold text-recording">
          {error}
        </div>
      )}

      {feedback && (
        <div className="rounded-[14px] bg-success/10 border border-success/30 px-4 py-3 text-base font-bold text-success">
          {feedback}
        </div>
      )}

      {/* Pending Access Requests (Owners only) */}
      {isOwner && requests.length > 0 && (
        <section className="rounded-[24px] bg-warning-bg/70 border-2 border-primary/40 p-6 space-y-4">
          <div className="flex items-center gap-2 text-warning-text">
            <UserPlus size={26} weight="fill" />
            <h2 className="text-2xl font-semibold">
              Solicitações de Acesso ({requests.length})
            </h2>
          </div>

          <div className="space-y-3">
            {requests.map((req) => (
              <div
                key={req.id}
                className="rounded-[18px] bg-surface border border-border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="font-bold text-lg text-on-surface">
                    {req.requester_name}
                  </p>
                  {req.message && (
                    <p className="text-base text-on-surface-muted">
                      “{req.message}”
                    </p>
                  )}
                  <p className="text-xs text-on-surface-muted">
                    Solicitado em{" "}
                    {new Date(req.created_at).toLocaleDateString("pt-BR")}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleReviewRequest(req.id, true, "contributor")
                    }
                    className="h-11 px-4 rounded-[12px] bg-success text-on-success font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle size={18} weight="fill" />
                    <span>Aprovar Membro</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReviewRequest(req.id, true, "owner")}
                    className="h-11 px-4 rounded-[12px] bg-primary text-on-primary font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Crown size={18} weight="fill" />
                    <span>Como Responsável</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReviewRequest(req.id, false)}
                    className="h-11 px-3.5 rounded-[12px] border border-recording/30 bg-recording/10 text-recording font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <XCircle size={18} weight="bold" />
                    <span>Recusar</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Shareable Invite Links (Owners only — Zero paid API) */}
      {isOwner && (
        <section className="rounded-[24px] bg-surface border border-border p-6 sm:p-7 shadow-[var(--shadow-album)] space-y-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-on-surface">
              <LinkSimple size={24} weight="bold" className="text-primary" />
              <h2 className="text-2xl font-semibold">
                Criar Link de Convite (para WhatsApp)
              </h2>
            </div>
            <p className="text-base text-on-surface-muted">
              Gere um link privado e envie você mesmo pelo WhatsApp para outro
              membro da família entrar direto no museu.
            </p>
          </div>

          <form
            onSubmit={handleCreateInvite}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="invite-role"
                className="block text-sm font-bold text-on-surface"
              >
                Papel de quem entrar
              </label>
              <select
                id="invite-role"
                value={inviteRole}
                onChange={(e) =>
                  setInviteRole(e.target.value as "contributor" | "owner")
                }
                className="w-full h-13 px-4 rounded-[14px] bg-background border-[1.5px] border-border text-base text-on-surface"
              >
                <option value="contributor">Membro da Família</option>
                <option value="owner">Responsável pela Família</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="invite-max"
                className="block text-sm font-bold text-on-surface"
              >
                Quantas pessoas podem usar
              </label>
              <select
                id="invite-max"
                value={inviteMaxUses}
                onChange={(e) => setInviteMaxUses(e.target.value)}
                className="w-full h-13 px-4 rounded-[14px] bg-background border-[1.5px] border-border text-base text-on-surface"
              >
                <option value="1">1 pessoa (mais seguro)</option>
                <option value="5">Até 5 pessoas</option>
                <option value="unlimited">Sem limite</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={creatingInvite}
              className="h-13 px-5 rounded-[14px] bg-primary hover:bg-primary-hover text-on-primary font-bold text-base flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
            >
              <LinkSimple size={20} weight="bold" />
              <span>{creatingInvite ? "Gerando..." : "Gerar Link"}</span>
            </button>
          </form>

          {invites.length > 0 && (
            <div className="space-y-3 pt-2">
              {invites.map((inv) => (
                <div
                  key={inv.id}
                  className="rounded-[16px] bg-background border border-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-lg text-on-surface tracking-wide">
                      {inv.code}
                    </p>
                    <p className="text-sm text-on-surface-muted">
                      {inv.role === "owner"
                        ? "Responsável"
                        : "Membro da Família"}{" "}
                      · Usos: {inv.uses_count}
                      {inv.max_uses ? ` de ${inv.max_uses}` : " (ilimitado)"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyInvite(inv)}
                      className="h-11 px-4 rounded-[12px] bg-surface border border-border hover:bg-surface-muted text-on-surface font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedId === inv.id ? (
                        <>
                          <Check size={18} weight="bold" className="text-success" />
                          <span>Copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy size={18} weight="bold" />
                          <span>Copiar Link</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => openWhatsAppShare(inv)}
                      className="h-11 px-4 rounded-[12px] bg-success text-on-success font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <WhatsappLogo size={20} weight="fill" />
                      <span>WhatsApp</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeactivateInvite(inv.id)}
                      aria-label="Desativar convite"
                      className="h-11 w-11 rounded-[12px] border border-recording/30 bg-recording/10 text-recording flex items-center justify-center cursor-pointer"
                    >
                      <Trash size={18} weight="bold" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Current Members Roster */}
      <section className="rounded-[24px] bg-surface border border-border p-6 sm:p-7 shadow-[var(--shadow-album)] space-y-4">
        <h2 className="text-2xl font-semibold text-on-surface">
          Pessoas com acesso ({members.length})
        </h2>

        {loading ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-16 rounded-[16px] bg-surface-muted" />
          </div>
        ) : (
          <div className="space-y-3">
            {members.map((member) => {
              const isMe = member.user_id === context.userId;
              const isMemberOwner = member.role === "owner";

              return (
                <div
                  key={member.id}
                  className="rounded-[18px] bg-background border border-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`h-12 w-12 rounded-full flex items-center justify-center shrink-0 ${
                        isMemberOwner
                          ? "bg-primary/15 text-primary"
                          : "bg-secondary/15 text-secondary"
                      }`}
                    >
                      {isMemberOwner ? (
                        <Crown size={24} weight="fill" />
                      ) : (
                        <Users size={24} weight="fill" />
                      )}
                    </div>
                    <div>
                      <p className="font-bold text-lg text-on-surface">
                        {member.display_name || "Membro da Família"}{" "}
                        {isMe && (
                          <span className="text-sm font-normal text-on-surface-muted">
                            (Você)
                          </span>
                        )}
                      </p>
                      <p className="text-sm font-bold text-on-surface-muted">
                        {isMemberOwner
                          ? "Responsável pela Família"
                          : "Membro da Família"}
                      </p>
                    </div>
                  </div>

                  {isOwner && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleOwner(member)}
                        className="h-11 px-4 rounded-[12px] bg-surface border border-border hover:bg-surface-muted text-on-surface font-bold text-sm cursor-pointer"
                      >
                        {isMemberOwner
                          ? "Mudar para Membro"
                          : "Tornar Responsável"}
                      </button>

                      {!isMe && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(member)}
                          aria-label="Remover membro"
                          className="h-11 w-11 rounded-[12px] border border-recording/30 bg-recording/10 text-recording flex items-center justify-center cursor-pointer"
                        >
                          <Trash size={18} weight="bold" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Privacy Setting (Owners only) */}
      {isOwner && (
        <section className="rounded-[22px] bg-surface border border-border p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck
              size={28}
              weight="fill"
              className="text-secondary shrink-0 mt-0.5"
            />
            <div>
              <h3 className="font-bold text-lg text-on-surface">
                Lista para Solicitação de Acesso
              </h3>
              <p className="text-sm text-on-surface-muted">
                Quando ativado, apenas o <strong>nome</strong> deste museu
                aparece para outros usuários pedirem aprovação. Nenhum conteúdo
                fica visível.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={savingPrivacy}
            onClick={handleTogglePrivacy}
            className={`h-12 px-5 rounded-[14px] font-bold text-base shrink-0 transition cursor-pointer ${
              allowRequests
                ? "bg-success text-on-success"
                : "bg-surface-muted text-on-surface border border-border"
            }`}
          >
            {allowRequests ? "Ativado" : "Oculto da lista"}
          </button>
        </section>
      )}
    </div>
  );
}
