import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Clock3,
  Loader2,
  MessageCircle,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  User,
  Wallet,
  XCircle,
} from "lucide-react";
import Button from "../components/common/Button.jsx";
import assistantService from "../services/assistantService.js";
import { formatBDT, getMonthName } from "../utils/currency.js";
import notify from "../utils/notify.js";
import { useAuth } from "../context/AuthContext.jsx";

const starterMessages = [
  "Summarize my spending so far this month",
  "Predict my total expenses for this month",
  "Which category has the highest predicted spending?",
  "Compare my forecast with my budget",
  "How much income have I recorded this month?",
  "Add an expense of ৳500 for Food & Dining",
  "Add an income of ৳10,000 for Salary",
  "Add an expense of ৳250 for Transportation",
  "Zarin"
];

const getChatStorageKey = (userId) => `assistant-chat-history:${userId}`;

const createChatMessage = (role, text) => ({
  role,
  text,
  at: new Date().toISOString(),
});

const formatMessageTime = (at) => {
  if (!at) return "";
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  const time = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  if (sameDay) return time;
  return `${date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  })}, ${time}`;
};

const loadChatHistory = (storageKey) => {
  try {
    const savedMessages = JSON.parse(
      window.localStorage.getItem(storageKey) || "[]",
    );
    if (!Array.isArray(savedMessages)) return [];
    return savedMessages.filter(
      (entry) =>
        entry &&
        (entry.role === "user" || entry.role === "assistant") &&
        typeof entry.text === "string",
    );
  } catch {
    return [];
  }
};

export const AssistantPage = () => {
  const { user } = useAuth();
  const chatStorageKey = getChatStorageKey(user._id);
  const [forecast, setForecast] = useState(null);
  const [forecastError, setForecastError] = useState("");
  const [messages, setMessages] = useState(() =>
    loadChatHistory(chatStorageKey),
  );
  const [message, setMessage] = useState("");
  const [pendingAction, setPendingAction] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const bottomRef = useRef(null);
  const storageWarningShown = useRef(false);
  const inputRef = useRef(null);

  const loadForecast = useCallback(async () => {
    try {
      setForecast(await assistantService.getForecast());
      setForecastError("");
    } catch (error) {
      setForecastError(error.message || "Could not load the expense forecast.");
    }
  }, []);

  useEffect(() => {
    loadForecast();
  }, [loadForecast]);
  useEffect(() => {
    try {
      window.localStorage.setItem(chatStorageKey, JSON.stringify(messages));
    } catch {
      if (!storageWarningShown.current) {
        notify.error("Could not save chat history in this browser.");
        storageWarningShown.current = true;
      }
    }
  }, [chatStorageKey, messages]);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, pendingAction]);

  const sendMessage = async (event, suggestedMessage) => {
    if (event) event.preventDefault();
    const text = (suggestedMessage || message).trim();
    if (!text || isSending) return;

    const history = messages
      .filter((entry) => entry.role === "user" || entry.role === "assistant")
      .slice(-8)
      .map(({ role, text: oldText }) => ({ role, text: oldText }));
    setMessages((current) => [...current, createChatMessage("user", text)]);
    setMessage("");
    setPendingAction(null);
    setIsSending(true);

    try {
      const result = await assistantService.chat({
        message: text,
        history,
        dataUseConsent: true,
      });
      setMessages((current) => [
        ...current,
        createChatMessage("assistant", result.reply),
      ]);
      setPendingAction(result.pendingAction || null);
    } catch (error) {
      notify.error(error.message || "Could not contact the AI assistant.");
      setMessages((current) => [
        ...current,
        createChatMessage(
          "assistant",
          error.message ||
            "Could not contact the AI assistant. Please try again.",
        ),
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const confirmAction = async () => {
    if (!pendingAction || isConfirming) return;
    setIsConfirming(true);
    try {
      const result = await assistantService.confirmTransaction(
        pendingAction,
        true,
      );
      const label = result.type === "EXPENSE" ? "Expense" : "Income";
      setMessages((current) => [
        ...current,
        createChatMessage(
          "assistant",
          `${label} saved: ${formatBDT(result.record.amount)} for ${result.record.category}.`,
        ),
      ]);
      setPendingAction(null);
      notify.success(`${label} added successfully`);
      await loadForecast();
    } catch (error) {
      notify.error(error.message || "Could not save this entry.");
    } finally {
      setIsConfirming(false);
    }
  };

  const cancelAction = () => {
    setPendingAction(null);
    setMessages((current) => [
      ...current,
      createChatMessage("assistant", "Entry cancelled. Nothing was saved."),
    ]);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5 pb-8">
      <header className="flex flex-col justify-between gap-1 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">
            AI Assistant
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Monthly spending forecast and transaction support.
          </p>
        </div>
      </header>

      <section
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-brand-950 to-slate-900 p-4 text-white shadow-xl shadow-slate-900/10 sm:p-5"
        aria-labelledby="forecast-heading"
      >
        <div className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-36 left-1/3 h-64 w-64 rounded-full bg-indigo-400/10 blur-3xl" />
        <div className="relative">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/10 text-brand-200">
                <TrendingUp className="h-5 w-5" />
              </span>
              <div>
                <h2
                  id="forecast-heading"
                  className="font-semibold tracking-tight"
                >
                  Your month-end outlook
                </h2>
                <p className="mt-0.5 text-xs text-slate-300">
                  A projection based on your spending patterns
                </p>
              </div>
            </div>
            {forecast && (
              <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-slate-200">
                {getMonthName(forecast.month)} {forecast.year}
              </span>
            )}
          </div>
          {forecastError ? (
            <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-rose-300/20 bg-rose-400/10 p-4 sm:flex-row sm:items-center">
              <p className="text-sm text-rose-100">{forecastError}</p>
              <button
                type="button"
                onClick={loadForecast}
                className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Try again
              </button>
            </div>
          ) : !forecast ? (
            <div className="flex min-h-28 items-center justify-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] text-sm text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin" />
              Preparing your forecast...
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.045] p-4 sm:p-5">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-300">
                    Predicted expenses
                  </p>
                  <p className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
                    {formatBDT(forecast.predictedTotal)}
                  </p>
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-300">
                    <Clock3 className="h-3.5 w-3.5" />
                    Estimated through {getMonthName(forecast.month)}
                  </p>
                </div>
                <p className="max-w-md text-xs leading-relaxed text-slate-400">
                  Estimate based on the last three complete months and your
                  current spending pace. Actual spending may differ.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  {
                    label: "Spent so far",
                    value: forecast.actualSpent,
                    icon: Wallet,
                  },
                  {
                    label: "Forecast remaining",
                    value: forecast.forecastRemaining,
                    icon: TrendingUp,
                  },
                  {
                    label: "Monthly budget",
                    value: forecast.budgetLimit,
                    icon: ShieldCheck,
                  },
                  {
                    label: "Budget left",
                    value: forecast.budgetLimit - forecast.actualSpent,
                    icon: ArrowUpRight,
                  },
                ].map(({ label, value, icon: MetricIcon }) => (
                  <div
                    key={label}
                    className="rounded-2xl border border-white/10 bg-white/[0.07] p-3"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-[11px] font-medium text-slate-300">
                        {label}
                      </p>
                      <MetricIcon className="h-4 w-4 text-brand-200" />
                    </div>
                    <p className="text-sm font-bold tracking-tight sm:text-base">
                      {formatBDT(value)}
                    </p>
                  </div>
                ))}
              </div>
              {forecast.categories.length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-white/[0.045] p-3 lg:col-span-2 sm:p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold">Category forecast</h3>
                    <span className="text-[11px] text-slate-400">
                      Top categories
                    </span>
                  </div>
                  <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                    {forecast.categories.slice(0, 4).map((item) => {
                      const share =
                        forecast.predictedTotal > 0
                          ? Math.min(
                              (item.predictedTotal / forecast.predictedTotal) *
                                100,
                              100,
                            )
                          : 0;
                      return (
                        <div key={item.category}>
                          <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                            <span className="truncate text-slate-200">
                              {item.category}
                            </span>
                            <span className="shrink-0 font-semibold text-white">
                              {formatBDT(item.predictedTotal)}
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-brand-300 to-indigo-300"
                              style={{ width: share + "%" }}
                            />
                          </div>
                          {/* <p className="mt-1.5 text-[10px] capitalize text-slate-400">
                            {item.confidence.toLowerCase()} confidence
                          </p> */}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_310px] lg:gap-6">
        <section
          className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.03]"
          aria-labelledby="chat-heading"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <MessageCircle className="h-5 w-5" />
              </span>
              <div>
                <h2
                  id="chat-heading"
                  className="text-sm font-bold text-slate-900"
                >
                  Chat with your assistant
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Ask about your spending or plan a transaction
                </p>
              </div>
            </div>
          </div>
          <div
            className="min-h-[360px] max-h-[560px] space-y-5 overflow-y-auto bg-gradient-to-b from-slate-50/70 to-white p-4 sm:min-h-[440px] sm:p-6"
            aria-live="polite"
            aria-label="Conversation messages"
          >
            {messages.length === 0 && (
              <div className="flex min-h-[310px] flex-col items-center justify-center px-4 py-10 text-center sm:min-h-[390px]">
                <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-[22px] bg-gradient-to-br from-brand-100 to-indigo-100 text-brand-700 shadow-inner">
                  <Sparkles className="h-7 w-7" />
                </div>
                <p className="text-lg font-semibold tracking-tight text-slate-900">
                  A clearer picture starts here.
                </p>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-500">
                  Ask a question about this month, get help understanding your
                  forecast, or prepare a transaction for review.
                </p>
                <div className="mt-5 flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-500 shadow-sm">
                  <MessageCircle className="h-3.5 w-3.5 text-brand-600" />
                  Try one of the conversation starters
                </div>
              </div>
            )}
            {messages.map((entry, index) => {
              const messageTime = formatMessageTime(entry.at);
              return (
              <div
                key={entry.role + "-" + index}
                className={
                  entry.role === "user"
                    ? "flex items-end justify-end gap-2.5"
                    : "flex items-end justify-start gap-2.5"
                }
              >
                {entry.role !== "user" && (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                    <Bot className="h-4 w-4" />
                  </span>
                )}
                <div
                  className={
                    entry.role === "user"
                      ? "flex max-w-[85%] flex-col items-end"
                      : "flex max-w-[85%] flex-col items-start"
                  }
                >
                  <div
                    className={
                      entry.role === "user"
                        ? "whitespace-pre-wrap rounded-2xl rounded-br-md bg-gradient-to-br from-brand-600 to-indigo-700 px-4 py-3 text-sm leading-relaxed text-white shadow-sm shadow-brand-900/10"
                        : "whitespace-pre-wrap rounded-2xl rounded-bl-md border border-slate-200/80 bg-white px-4 py-3 text-sm leading-relaxed text-slate-700 shadow-sm"
                    }
                  >
                    {entry.text}
                  </div>
                  {messageTime && (
                    <time
                      dateTime={entry.at}
                      className="mt-1 px-1 text-[10px] font-medium text-slate-400"
                    >
                      {messageTime}
                    </time>
                  )}
                </div>
                {entry.role === "user" && (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-600">
                    <User className="h-4 w-4" />
                  </span>
                )}
              </div>
            );
            })}
            {isSending && (
              <div className="flex items-end gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                  <Bot className="h-4 w-4" />
                </span>
                <div className="flex items-center gap-2 rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500 shadow-sm">
                  <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
                  Thinking...
                </div>
              </div>
            )}
            {pendingAction && (
              <div className="ml-10 rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-4 shadow-sm sm:ml-11">
                <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-amber-950">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                    <AlertTriangle className="h-4 w-4" />
                  </span>
                  Review before saving
                </div>
                <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 border-y border-amber-100 py-3 text-sm text-slate-600">
                  <span>Type</span>
                  <strong className="text-right text-slate-900">
                    {pendingAction.type}
                  </strong>
                  <span>Amount</span>
                  <strong className="text-right text-slate-900">
                    {formatBDT(pendingAction.data.amount)}
                  </strong>
                  <span>Category</span>
                  <strong className="text-right text-slate-900">
                    {pendingAction.data.category}
                  </strong>
                  {pendingAction.data.description && (
                    <>
                      <span>Description</span>
                      <strong className="text-right text-slate-900">
                        {pendingAction.data.description}
                      </strong>
                    </>
                  )}
                  {pendingAction.data.date && (
                    <>
                      <span>Date</span>
                      <strong className="text-right text-slate-900">
                        {pendingAction.data.date}
                      </strong>
                    </>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={confirmAction}
                    loading={isConfirming}
                    iconLeft={CheckCircle2}
                  >
                    Confirm and save
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={cancelAction}
                    disabled={isConfirming}
                    iconLeft={XCircle}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
          <div className="border-t border-slate-100 bg-white p-4 sm:p-5">
            <form
              onSubmit={sendMessage}
              className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 transition focus-within:border-brand-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-brand-500/10"
            >
              <input
                ref={inputRef}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                maxLength={2000}
                placeholder="Ask about your spending or enter a transaction..."
                aria-label="Message your finance assistant"
                className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
              />
              <Button
                type="submit"
                disabled={isSending || !message.trim()}
                loading={isSending}
                iconLeft={Send}
                className="!rounded-xl !px-4 !py-2.5"
              >
                Send
              </Button>
            </form>
          </div>
        </section>

        <aside className="space-y-4 lg:sticky lg:top-5">
          <section
            className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-900/[0.03] sm:p-5"
            aria-labelledby="suggestions-heading"
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2
                  id="suggestions-heading"
                  className="text-sm font-bold text-slate-900"
                >
                  Conversation starters
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Choose a prompt to get going
                </p>
              </div>
              
            </div>
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Understand your money
            </p>
            <div className="space-y-1.5">
              {starterMessages.slice(0, 5).map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => {
                    setMessage(suggestion);
                    inputRef.current?.focus();
                  }}
                  className="group flex w-full items-center justify-between gap-2 rounded-xl border border-transparent px-3 py-2.5 text-left text-xs leading-relaxed text-slate-600 transition hover:border-brand-100 hover:bg-brand-50 hover:text-brand-800 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                >
                  <span>{suggestion}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition group-hover:text-brand-600" />
                </button>
              ))}
            </div>
            <p className="mb-2 mt-4 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Prepare a transaction
            </p>
            <div className="space-y-1.5">
              {starterMessages.slice(5).map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => {
                    setMessage(suggestion);
                    inputRef.current?.focus();
                  }}
                  className="group flex w-full items-center justify-between gap-2 rounded-xl border border-transparent px-3 py-2.5 text-left text-xs leading-relaxed text-slate-600 transition hover:border-emerald-100 hover:bg-emerald-50 hover:text-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                >
                  <span>{suggestion}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition group-hover:text-emerald-600" />
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};

export default AssistantPage;
