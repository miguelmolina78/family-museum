"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  HouseLine,
  PlusCircle,
  LockSimple,
  PaperPlaneTilt,
  Ticket,
  CheckCircle,
  Clock,
  Crown,
  Users,
  ArrowRight,
  Sparkle,
} from "@phosphor-icons/react";
import { createClient } from "@/lib/supabase/client";
import { useFamily } from "@/components/FamilyContext";
import type {
  DiscoverableMuseum,
  FamilyAccessRequest,
} from "@/types/database";

export default function MuseusPage() {
  const router = useRouter();
  const {
    context,
    memberships,
    userId,
    selectFamily,
    refreshFamily,
    error: contextError,
  } = useFamily();

  // Discoverable museums & user's own requests
  const [discoverable, setDiscoverable] = useState<DiscoverableMuseum[]>([]);
  const [myRequests, setMyRequests] = useState<FamilyAccessRequest[]>([]);
  const [loadingList, setLoadingList] = useState(true);

  // Create museum form
  const [showCreate, setShowCreate] = useState(memberships.length === 0);
  const [newMuseumName, setNewMuseumName] = useState("");
  const [ownerDisplayName, setOwnerDisplayName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Redeem invite code
  const [inviteCode, setInviteCode] = useState("");
  const [inviteDisplayName, setInviteDisplayName] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  // Request access inline form
  const [requestingMuseum, setRequestingMuseum] =
    useState<DiscoverableMuseum | null>(null);
  const [requesterName, setRequesterName] = useState("");
  const [requestMessage, setRequestMessage] = useState("");
  const [sendingRequest, setSendingRequest] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [requestSuccess, setRequestSuccess] = useState<string | null>(null);

  const loadDirectory = useCallback(async () => {
    if (!userId) return;
    setLoadingList(true);
    try {
      const supabase = createClient();
      const [museumsRes, requestsRes] = await Promise.all([
        supabase.rpc("list_discoverable_museums"),
        supabase
          .from("family_access_requests")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),
      ]);

      if (museumsRes.data) {
        setDiscoverable(museumsRes.data as DiscoverableMuseum[]);
      }
      if (requestsRes.data) {
        setMyRequests(requestsRes.data as FamilyAccessRequest[]);
      }
    } finally {
      setLoadingList(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  useEffect(() => {
    if (memberships.length === 0) {
      setShowCreate(true);
    }
  }, [memberships.length]);

  async function handleCreateMuseum(e: React.FormEvent) {
    e.preventDefault();
    if (!newMuseumName.trim()) {
      setCreateError("Digite um nome para o museu.");
      return;
    }

    setCreating(true);
    setCreateError(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("create_family_with_owner", {
        family_name: newMuseumName.trim(),
        owner_display_name: ownerDisplayName.trim() || null,
      });

      if (error) {
        setCreateError(error.message);
        return;
      }

      setNewMuseumName("");
      setOwnerDisplayName("");
      setShowCreate(false);
      await refreshFamily(typeof data === "string" ? data : undefined);
      router.push("/museu");
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : "Erro ao criar museu."
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleRedeemInvite(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = inviteCode
      .trim()
      .replace(/^.*\/convite\//i, "")
      .replace(/[^a-zA-Z0-9-]/g, "");

    if (!cleaned) {
      setInviteError("Digite ou cole o código do convite.");
      return;
    }

    setRedeeming(true);
    setInviteError(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("redeem_family_invite", {
        invite_code: cleaned,
        member_display_name: inviteDisplayName.trim() || null,
      });

      if (error) {
        setInviteError(error.message);
        return;
      }

      setInviteCode("");
      await refreshFamily(typeof data === "string" ? data : undefined);
      router.push("/museu");
    } catch (err) {
      setInviteError(
        err instanceof Error ? err.message : "Código de convite inválido."
      );
    } finally {
      setRedeeming(false);
    }
  }

  async function handleSendRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!requestingMuseum || !userId) return;
    if (!requesterName.trim()) {
      setRequestError("Informe seu nome para que o responsável reconheça você.");
      return;
    }

    setSendingRequest(true);
    setRequestError(null);
    setRequestSuccess(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.from("family_access_requests").insert({
        family_id: requestingMuseum.id,
        user_id: userId,
        requester_name: requesterName.trim(),
        message: requestMessage.trim() || null,
      });

      if (error) {
        setRequestError(error.message);
        return;
      }

      setRequestSuccess(
        `Solicitação enviada para "${requestingMuseum.name}". Assim que um responsável aprovar, o museu aparecerá aqui.`
      );
      setRequestingMuseum(null);
      setRequesterName("");
      setRequestMessage("");
      await loadDirectory();
    } catch (err) {
      setRequestError(
        err instanceof Error ? err.message : "Erro ao enviar solicitação."
      );
    } finally {
      setSendingRequest(false);
    }
  }

  const myMuseumIds = new Set(memberships.map((m) => m.family.id));
  const otherMuseums = discoverable.filter((m) => !myMuseumIds.has(m.id));

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl sm:text-4xl font-semibold text-on-surface">
          Meus Museus
        </h1>
        <p className="text-base sm:text-lg text-on-surface-muted">
          Sua conta pode participar de vários museus privados — da sua família,
          de amigos ou de memórias da cidade.
        </p>
      </header>

      {contextError && (
        <div className="rounded-[16px] bg-recording/10 border border-recording/30 p-4 text-base font-bold text-recording">
          {contextError}
        </div>
      )}

      {/* 1. User's Existing Museums */}
      {memberships.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-semibold text-on-surface">
              Museus que você participa ({memberships.length})
            </h2>
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="h-12 px-4 rounded-[14px] bg-primary hover:bg-primary-hover text-on-primary font-bold text-base inline-flex items-center gap-2 transition cursor-pointer"
            >
              <PlusCircle size={22} weight="fill" />
              <span>{showCreate ? "Fechar formulário" : "Criar Novo Museu"}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {memberships.map((m) => {
              const isActive = context?.family.id === m.family.id;
              return (
                <div
                  key={m.family.id}
                  className={`rounded-[22px] bg-surface border-2 p-5 shadow-[var(--shadow-album)] flex flex-col justify-between gap-4 ${
                    isActive ? "border-primary" : "border-border"
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display font-semibold text-xl text-on-surface leading-snug">
                        {m.family.name}
                      </h3>
                      {isActive && (
                        <span className="px-3 py-1 rounded-full bg-primary/15 text-primary text-xs font-bold shrink-0">
                          Aberto agora
                        </span>
                      )}
                    </div>
                    <p className="inline-flex items-center gap-1.5 text-sm font-bold text-on-surface-muted">
                      {m.role === "owner" ? (
                        <>
                          <Crown size={18} weight="fill" className="text-primary" />
                          <span>Responsável pela Família</span>
                        </>
                      ) : (
                        <>
                          <Users size={18} weight="fill" className="text-secondary" />
                          <span>Membro da Família</span>
                        </>
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      selectFamily(m.family.id);
                      router.push("/museu");
                    }}
                    className="w-full h-12 rounded-[14px] bg-secondary hover:bg-secondary-hover text-on-secondary font-bold text-base flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <span>Abrir este Museu</span>
                    <ArrowRight size={20} weight="bold" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Create New Museum */}
      {showCreate && (
        <section className="rounded-[24px] bg-surface border border-border p-6 sm:p-8 shadow-[var(--shadow-album)]">
          <div className="flex items-center gap-3 mb-5">
            <div className="h-12 w-12 rounded-full bg-primary/15 text-primary flex items-center justify-center shrink-0">
              <HouseLine size={26} weight="fill" />
            </div>
            <div>
              <h2 className="text-2xl font-semibold text-on-surface">
                Criar Novo Museu
              </h2>
              <p className="text-base text-on-surface-muted">
                Dê um nome ao novo acervo privado
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateMuseum} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="new-museum-name"
                  className="block text-base font-bold text-on-surface"
                >
                  Nome do Museu
                </label>
                <input
                  id="new-museum-name"
                  type="text"
                  value={newMuseumName}
                  onChange={(e) => setNewMuseumName(e.target.value)}
                  placeholder="Ex.: Museu da Vó Marilena"
                  required
                  className="w-full h-14 px-4 rounded-[16px] bg-background border-[1.5px] border-border text-lg text-on-surface placeholder:text-on-surface-muted/60"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="owner-display-name"
                  className="block text-base font-bold text-on-surface"
                >
                  Seu nome neste museu
                </label>
                <input
                  id="owner-display-name"
                  type="text"
                  value={ownerDisplayName}
                  onChange={(e) => setOwnerDisplayName(e.target.value)}
                  placeholder="Ex.: Ale, Vó Marilena..."
                  className="w-full h-14 px-4 rounded-[16px] bg-background border-[1.5px] border-border text-lg text-on-surface placeholder:text-on-surface-muted/60"
                />
              </div>
            </div>

            {createError && (
              <p className="rounded-[12px] bg-recording/10 border border-recording/30 px-4 py-3 text-base font-bold text-recording">
                {createError}
              </p>
            )}

            <button
              type="submit"
              disabled={creating}
              className="h-[58px] px-7 rounded-[16px] bg-primary hover:bg-primary-hover text-on-primary font-bold text-lg inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
            >
              <Sparkle size={22} weight="fill" />
              <span>{creating ? "Criando museu..." : "Criar Museu"}</span>
            </button>
          </form>
        </section>
      )}

      {/* 3. Redeem Invite Code */}
      <section className="rounded-[24px] bg-surface border border-border p-6 sm:p-7 shadow-[var(--shadow-album)] space-y-4">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-full bg-secondary/15 text-secondary flex items-center justify-center shrink-0">
            <Ticket size={24} weight="fill" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-semibold text-on-surface">
              Entrar com Código ou Link de Convite
            </h2>
            <p className="text-base text-on-surface-muted">
              Recebeu um convite de um responsável pelo WhatsApp? Cole aqui.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleRedeemInvite}
          className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
        >
          <div className="space-y-1.5">
            <label
              htmlFor="invite-code"
              className="block text-sm font-bold text-on-surface"
            >
              Código ou link do convite
            </label>
            <input
              id="invite-code"
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="Ex.: FAM-8492"
              className="w-full h-14 px-4 rounded-[14px] bg-background border-[1.5px] border-border text-base text-on-surface"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="invite-name"
              className="block text-sm font-bold text-on-surface"
            >
              Seu nome (como aparecerá na família)
            </label>
            <input
              id="invite-name"
              type="text"
              value={inviteDisplayName}
              onChange={(e) => setInviteDisplayName(e.target.value)}
              placeholder="Ex.: Primo Carlos"
              className="w-full h-14 px-4 rounded-[14px] bg-background border-[1.5px] border-border text-base text-on-surface"
            />
          </div>

          <button
            type="submit"
            disabled={redeeming}
            className="h-14 px-5 rounded-[14px] bg-secondary hover:bg-secondary-hover text-on-secondary font-bold text-base flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
          >
            <CheckCircle size={22} weight="fill" />
            <span>{redeeming ? "Entrando..." : "Entrar no Museu"}</span>
          </button>
        </form>

        {inviteError && (
          <p className="rounded-[12px] bg-recording/10 border border-recording/30 px-4 py-3 text-base font-bold text-recording">
            {inviteError}
          </p>
        )}
      </section>

      {/* 4. Existing Museums Directory (Names Only + Request Access) */}
      <section className="rounded-[24px] bg-surface border border-border p-6 sm:p-7 shadow-[var(--shadow-album)] space-y-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-on-surface">
            <LockSimple size={24} weight="fill" className="text-primary" />
            <h2 className="text-xl sm:text-2xl font-semibold">
              Museus Existentes — Solicitar Acesso
            </h2>
          </div>
          <p className="text-base text-on-surface-muted">
            Por privacidade (LGPD), nenhum objeto, foto ou história fica visível
            antes da aprovação de um responsável pelo museu.
          </p>
        </div>

        {requestSuccess && (
          <div className="rounded-[14px] bg-success/10 border border-success/30 px-4 py-3 text-base font-bold text-success">
            {requestSuccess}
          </div>
        )}

        {loadingList ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-16 rounded-[16px] bg-surface-muted" />
            <div className="h-16 rounded-[16px] bg-surface-muted" />
          </div>
        ) : otherMuseums.length === 0 ? (
          <p className="text-base text-on-surface-muted bg-background rounded-[16px] p-5 border border-border">
            Não há outros museus disponíveis para solicitação no momento.
          </p>
        ) : (
          <div className="space-y-3">
            {otherMuseums.map((museum) => {
              const latestReq = myRequests.find(
                (r) => r.family_id === museum.id
              );
              const isRequestingThis = requestingMuseum?.id === museum.id;

              return (
                <div
                  key={museum.id}
                  className="rounded-[18px] bg-background border border-border p-4 sm:p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="font-display font-semibold text-xl text-on-surface">
                        {museum.name}
                      </p>
                      <p className="text-sm text-on-surface-muted">
                        Acervo privado · acesso somente com aprovação
                      </p>
                    </div>

                    {latestReq?.status === "pending" ? (
                      <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-warning-bg text-warning-text font-bold text-sm shrink-0">
                        <Clock size={18} weight="bold" />
                        Aguardando aprovação
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setRequestingMuseum(isRequestingThis ? null : museum);
                          setRequestError(null);
                        }}
                        className="h-12 px-5 rounded-[14px] bg-primary hover:bg-primary-hover text-on-primary font-bold text-base inline-flex items-center justify-center gap-2 transition cursor-pointer shrink-0"
                      >
                        <PaperPlaneTilt size={20} weight="fill" />
                        <span>
                          {latestReq?.status === "rejected"
                            ? "Solicitar novamente"
                            : "Solicitar acesso"}
                        </span>
                      </button>
                    )}
                  </div>

                  {isRequestingThis && (
                    <form
                      onSubmit={handleSendRequest}
                      className="pt-4 border-t border-border space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label
                            htmlFor="req-name"
                            className="block text-sm font-bold text-on-surface"
                          >
                            Seu nome
                          </label>
                          <input
                            id="req-name"
                            type="text"
                            value={requesterName}
                            onChange={(e) => setRequesterName(e.target.value)}
                            placeholder="Ex.: João (neto da Vó Marilena)"
                            required
                            className="w-full h-12 px-4 rounded-[12px] bg-surface border-[1.5px] border-border text-base text-on-surface"
                          />
                        </div>
                        <div className="space-y-1">
                          <label
                            htmlFor="req-msg"
                            className="block text-sm font-bold text-on-surface"
                          >
                            Recado para o responsável (opcional)
                          </label>
                          <input
                            id="req-msg"
                            type="text"
                            value={requestMessage}
                            onChange={(e) => setRequestMessage(e.target.value)}
                            placeholder="Ex.: Quero contar histórias das fotos!"
                            className="w-full h-12 px-4 rounded-[12px] bg-surface border-[1.5px] border-border text-base text-on-surface"
                          />
                        </div>
                      </div>

                      {requestError && (
                        <p className="text-sm font-bold text-recording">
                          {requestError}
                        </p>
                      )}

                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={sendingRequest}
                          className="h-12 px-5 rounded-[12px] bg-secondary hover:bg-secondary-hover text-on-secondary font-bold text-base cursor-pointer disabled:opacity-60"
                        >
                          {sendingRequest
                            ? "Enviando..."
                            : "Enviar solicitação"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setRequestingMuseum(null)}
                          className="h-12 px-4 rounded-[12px] border border-border bg-surface text-on-surface-muted font-bold text-base cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
