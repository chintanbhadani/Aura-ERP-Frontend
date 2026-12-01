import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  X,
  Send,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Loader2,
  Trash2,
  TrendingUp,
  Receipt,
  Package,
  Wallet,
  RotateCcw,
  History,
  MessageSquarePlus,
  MessageSquare,
} from 'lucide-react';
import {
  fetchAiConfig,
  fetchAiSessions,
  fetchAiSessionById,
  deleteAiSession,
  updateAiMessageAction,
  sendAiChatMessage,
  createInvoice,
  createExpense,
  createCashQuickEntry,
  type AiConfigResponse,
  type AiPendingAction,
  type AiChatSessionSummary,
} from '../services/api';
import { useCurrency } from '../helper/currency';
import { successToast, errorToast } from '../helper/toast';

interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  modelUsed?: string;
  toolsUsed?: string[];
  pendingAction?: AiPendingAction;
  actionStatus?: 'pending' | 'executing' | 'completed' | 'cancelled';
  actionResult?: {
    label: string;
    route: string;
  };
  actionError?: string;
}

interface AiAssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

const ACTIVE_SESSION_KEY = 'aura_ai_active_session_id';

const STARTER_PROMPTS = [
  {
    icon: TrendingUp,
    label: "Today's Summary",
    prompt: "Give me today's summary report (sales, expenses, cash movements, and gross profit).",
  },
  {
    icon: Wallet,
    label: 'Monthly Analysis',
    prompt: 'Give me this month’s full business summary including total sales, expenses breakdown, net profit, top products, and top customers.',
  },
  {
    icon: Package,
    label: 'Low Stock Check',
    prompt: 'Check stock valuation and show any low stock or out-of-stock items.',
  },
  {
    icon: Receipt,
    label: 'Create Draft Invoice',
    prompt: 'Help me create a draft sales invoice. Ask me for the customer, items, quantities, and payment mode.',
  },
];

// Lightweight formatter for AI markdown (headings, lists, bold, code, tables)
function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;

  const formatInline = (line: string, keyPrefix: string) => {
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={`${keyPrefix}-${idx}`} className="font-bold text-gray-900">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code key={`${keyPrefix}-${idx}`} className="px-1 py-0.5 rounded bg-gray-100 text-emerald-700 font-mono text-[11px]">
            {part.slice(1, -1)}
          </code>
        );
      }
      return part;
    });
  };

  while (i < lines.length) {
    const line = lines[i];

    // Markdown table detection
    if (line.trim().startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().startsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }
      const parseRow = (rowStr: string) =>
        rowStr
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());

      const headers = parseRow(tableLines[0]);
      const dataRows = tableLines
        .slice(1)
        .filter((r) => !/^\|?[\s\-:|]+\|?$/.test(r))
        .map(parseRow);

      elements.push(
        <div key={`tbl-${i}`} className="my-2 overflow-x-auto rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-[11px] text-left">
            <thead className="bg-gray-50 border-b border-gray-200 text-gray-700 font-bold">
              <tr>
                {headers.map((h, hIdx) => (
                  <th key={hIdx} className="px-2.5 py-1.5 whitespace-nowrap">
                    {formatInline(h, `th-${i}-${hIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {dataRows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-gray-50/70">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-2.5 py-1.5 text-gray-700 whitespace-nowrap">
                      {formatInline(cell, `td-${i}-${rIdx}-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (line.startsWith('### ')) {
      elements.push(
        <h4 key={`h3-${i}`} className="text-xs font-black text-gray-900 mt-2.5 mb-1">
          {formatInline(line.slice(4), `h3-${i}`)}
        </h4>
      );
    } else if (line.startsWith('## ')) {
      elements.push(
        <h3 key={`h2-${i}`} className="text-sm font-black text-gray-900 mt-2.5 mb-1">
          {formatInline(line.slice(3), `h2-${i}`)}
        </h3>
      );
    } else if (/^\s*[-*•]\s+/.test(line)) {
      const content = line.replace(/^\s*[-*•]\s+/, '');
      elements.push(
        <div key={`li-${i}`} className="flex items-start gap-1.5 my-0.5 pl-1">
          <span className="text-emerald-600 font-bold mt-0.5">•</span>
          <span className="flex-1 text-gray-700 leading-relaxed">{formatInline(content, `li-${i}`)}</span>
        </div>
      );
    } else if (line.trim() === '') {
      elements.push(<div key={`sp-${i}`} className="h-1.5" />);
    } else {
      elements.push(
        <p key={`p-${i}`} className="text-gray-700 leading-relaxed my-0.5">
          {formatInline(line, `p-${i}`)}
        </p>
      );
    }

    i++;
  }

  return <div className="text-xs space-y-0.5">{elements}</div>;
}

export const AiAssistantDrawer: React.FC<AiAssistantDrawerProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { symbol } = useCurrency();
  const currencyLabel = symbol || 'USh';

  const [config, setConfig] = useState<AiConfigResponse | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const [sessions, setSessions] = useState<AiChatSessionSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      loadConfig();
      initializeHistory();
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [isOpen]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const loadConfig = async () => {
    try {
      const res = await fetchAiConfig();
      setConfig(res);
    } catch (err) {
      console.error('Failed to load AI config:', err);
    }
  };

  const initializeHistory = async () => {
    try {
      setLoadingHistory(true);
      const list = await fetchAiSessions();
      setSessions(list);

      const savedId = localStorage.getItem(ACTIVE_SESSION_KEY);
      const targetId =
        (savedId && list.some((s) => s.id === savedId) ? savedId : null) ||
        (list.length > 0 ? list[0].id : null);

      if (targetId) {
        await loadSessionMessages(targetId);
      } else {
        setActiveSessionId(null);
        setMessages([]);
      }
    } catch (err) {
      console.error('Failed to load AI history:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const refreshSessionsList = async () => {
    try {
      const list = await fetchAiSessions();
      setSessions(list);
    } catch (_) {}
  };

  const loadSessionMessages = async (sessionId: string) => {
    try {
      setLoadingHistory(true);
      const data = await fetchAiSessionById(sessionId);
      setActiveSessionId(data.session.id);
      localStorage.setItem(ACTIVE_SESSION_KEY, data.session.id);
      setMessages(
        data.messages.map((m) => ({
          id: m.id,
          role: m.role,
          text: m.text,
          modelUsed: m.modelUsed || undefined,
          toolsUsed: m.toolsUsed || undefined,
          pendingAction: m.pendingAction || undefined,
          actionStatus: m.actionStatus || (m.pendingAction ? 'pending' : undefined),
          actionResult: m.actionResult || undefined,
        }))
      );
      setShowHistory(false);
    } catch (err) {
      console.error('Failed to load session:', err);
      localStorage.removeItem(ACTIVE_SESSION_KEY);
      setActiveSessionId(null);
      setMessages([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleStartNewChat = () => {
    localStorage.removeItem(ACTIVE_SESSION_KEY);
    setActiveSessionId(null);
    setMessages([]);
    setShowHistory(false);
    setTimeout(() => inputRef.current?.focus(), 80);
  };

  const handleDeleteSession = async (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    try {
      await deleteAiSession(sessionId);
      const remaining = sessions.filter((s) => s.id !== sessionId);
      setSessions(remaining);
      if (activeSessionId === sessionId) {
        if (remaining.length > 0) {
          await loadSessionMessages(remaining[0].id);
        } else {
          handleStartNewChat();
        }
      }
      successToast('Chat deleted');
    } catch (err) {
      errorToast('Failed to delete chat');
    }
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || sending) return;

    const tempUserId = `u-${Date.now()}`;
    const userMsg: ChatMessageItem = {
      id: tempUserId,
      role: 'user',
      text,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!overrideText) setInput('');
    setSending(true);
    setShowHistory(false);

    try {
      const res = await sendAiChatMessage({
        sessionId: activeSessionId,
        message: text,
        currencySymbol: currencyLabel,
      });

      if (res.sessionId) {
        setActiveSessionId(res.sessionId);
        localStorage.setItem(ACTIVE_SESSION_KEY, res.sessionId);
      }

      const assistantMsg: ChatMessageItem = {
        id: res.assistantMessage?.id || `a-${Date.now()}`,
        role: 'assistant',
        text: res.reply,
        modelUsed: res.modelUsed,
        toolsUsed: res.toolsUsed,
        pendingAction: res.pendingAction,
        actionStatus: res.pendingAction ? 'pending' : undefined,
      };

      setMessages((prev) => [
        ...prev.map((m) =>
          m.id === tempUserId && res.userMessage?.id ? { ...m, id: res.userMessage.id } : m
        ),
        assistantMsg,
      ]);

      refreshSessionsList();
    } catch (err: any) {
      const errText =
        err.response?.data?.error ||
        err.message ||
        'Failed to contact Aura AI.';

      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: `**Error:** ${errText}`,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleConfirmAction = async (messageId: string, action: AiPendingAction) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, actionStatus: 'executing', actionError: undefined } : m))
    );

    try {
      let actionResult: { label: string; route: string } | undefined;

      if (action.kind === 'CREATE_DRAFT_INVOICE') {
        const created = await createInvoice(action.payload);
        const createdId = created.id || created.invoice?.id;
        const invNum = created.invoiceNumber || created.invoice?.invoiceNumber || 'Draft Invoice';
        const isSales = action.payload.type === 'SALES';
        actionResult = {
          label: `Open ${invNum}`,
          route: isSales ? `/invoices/sales/new?id=${createdId}` : `/invoices/purchase/new?id=${createdId}`,
        };
        successToast(`${invNum} created as Draft`);
      } else if (action.kind === 'CREATE_EXPENSE') {
        await createExpense(action.payload);
        actionResult = { label: 'View in Expenses', route: '/expenses' };
        successToast('Expense recorded successfully');
      } else if (action.kind === 'CREATE_CASH_MOVEMENT') {
        await createCashQuickEntry(action.payload);
        actionResult = { label: 'Open Cash Book', route: '/finance/cash-book' };
        successToast('Cash movement recorded successfully');
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? { ...m, actionStatus: 'completed', actionResult }
            : m
        )
      );

      // Persist action state to PostgreSQL
      updateAiMessageAction(messageId, 'completed', actionResult || null).catch(() => {});
    } catch (err: any) {
      const msg = err.response?.data?.error || err.message || 'Failed to save record';
      errorToast(msg);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? { ...m, actionStatus: 'pending', actionError: msg }
            : m
        )
      );
    }
  };

  const handleCancelAction = (messageId: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, actionStatus: 'cancelled' } : m))
    );
    updateAiMessageAction(messageId, 'cancelled', null).catch(() => {});
  };

  const formatCur = (amt?: number) =>
    `${currencyLabel} ${Number(amt || 0).toLocaleString('en-US')}`;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/35 backdrop-blur-xs"
          />

          {/* Slide-over Drawer */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="relative z-10 w-full max-w-lg bg-white h-full shadow-2xl border-l border-gray-200 flex flex-col"
          >
            {/* Header */}
            <div className="px-5 py-3.5 border-b border-gray-200 bg-gradient-to-r from-emerald-50/80 via-white to-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-sm shrink-0">
                  <Sparkles className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-black text-gray-900 text-sm truncate">Aura ERP AI</h2>
                  <p className="text-[11px] text-gray-500 font-medium truncate">
                    {config?.configured
                      ? `Connected · ${config.model}`
                      : 'Setup required · Paste Google AI Studio key'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleStartNewChat}
                  className="px-2.5 py-1.5 rounded-lg text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                  title="Start a new conversation"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">New Chat</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowHistory(!showHistory)}
                  className={`p-2 rounded-lg transition-colors cursor-pointer relative ${
                    showHistory
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'text-gray-400 hover:text-gray-700 hover:bg-gray-100'
                  }`}
                  title="Chat History (Saved in Database)"
                >
                  <History className="w-4 h-4" />
                  {sessions.length > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-emerald-600 text-white text-[9px] font-bold flex items-center justify-center">
                      {sessions.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Saved History Panel */}
            {showHistory && (
              <div className="p-4 bg-gray-50 border-b border-gray-200 space-y-2.5 max-h-72 overflow-y-auto shrink-0">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-gray-900 flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-emerald-600" />
                    Saved Conversations ({sessions.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowHistory(false)}
                    className="text-[11px] font-bold text-gray-500 hover:text-gray-700 cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                {sessions.length === 0 ? (
                  <p className="text-xs text-gray-500 italic py-2">
                    No saved conversations yet. Send a message to start!
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {sessions.map((s) => {
                      const isActive = s.id === activeSessionId;
                      return (
                        <div
                          key={s.id}
                          onClick={() => loadSessionMessages(s.id)}
                          className={`p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 cursor-pointer group ${
                            isActive
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                              : 'bg-white border-gray-200 hover:border-emerald-300 hover:bg-emerald-50/40'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <MessageSquare
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isActive ? 'text-emerald-600' : 'text-gray-400'
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-gray-900 truncate">
                                {s.title}
                              </div>
                              <div className="text-[10px] text-gray-500 flex items-center gap-2">
                                <span>
                                  {new Date(s.updatedAt).toLocaleDateString('en-GB', {
                                    day: '2-digit',
                                    month: 'short',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                                <span>·</span>
                                <span>{s.messageCount || 0} msgs</span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => handleDeleteSession(e, s.id)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
                            title="Delete conversation"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Chat Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50/50">
              {loadingHistory && messages.length === 0 ? (
                <div className="flex items-center justify-center py-12 text-xs text-gray-500 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                  <span>Loading saved chat history...</span>
                </div>
              ) : messages.length === 0 ? (
                <div className="py-6 space-y-5">
                  <div className="text-center space-y-2 px-4">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                      <Sparkles className="w-6 h-6" />
                    </div>
                    <h3 className="font-black text-gray-900 text-base">
                      Ask About Reports or Record Entries
                    </h3>
                    <p className="text-xs text-gray-500 leading-relaxed">
                      Analyze any day or month's sales, expenses & profit, check low stock, or create draft invoices and cash entries. Your chats are saved automatically.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-2 px-1">
                    {STARTER_PROMPTS.map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSend(item.prompt)}
                        className="text-left p-3 rounded-2xl bg-white hover:bg-emerald-50/70 border border-gray-200 hover:border-emerald-300 transition-all flex items-center gap-3 group cursor-pointer shadow-2xs"
                      >
                        <div className="w-8 h-8 rounded-xl bg-gray-100 group-hover:bg-emerald-100 text-gray-600 group-hover:text-emerald-700 flex items-center justify-center shrink-0 transition-colors">
                          <item.icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-gray-900 group-hover:text-emerald-800">
                            {item.label}
                          </div>
                          <div className="text-[11px] text-gray-500 truncate">{item.prompt}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 shadow-2xs ${
                        msg.role === 'user'
                          ? 'bg-emerald-600 text-white text-xs font-medium rounded-br-sm'
                          : 'bg-white border border-gray-200/90 text-gray-800 rounded-bl-sm w-full'
                      }`}
                    >
                      {msg.role === 'user' ? (
                        <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                      ) : (
                        <>
                          {renderFormattedText(msg.text)}
                          {msg.modelUsed && (
                            <div className="mt-2 pt-1.5 border-t border-gray-100 flex items-center justify-between text-[10px] text-gray-400">
                              <span>Model: {msg.modelUsed}</span>
                              {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                                <span className="truncate max-w-[200px]">
                                  Tools: {Array.from(new Set(msg.toolsUsed)).join(', ')}
                                </span>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    {/* Interactive Action Confirmation Card */}
                    {msg.pendingAction && (
                      <div className="mt-2 w-full rounded-2xl bg-white border border-emerald-200 shadow-sm overflow-hidden text-xs">
                        <div className="px-3.5 py-2.5 bg-emerald-50/70 border-b border-emerald-100 flex items-center justify-between">
                          <div>
                            <div className="font-black text-gray-900 text-xs">{msg.pendingAction.title}</div>
                            <div className="text-[11px] text-gray-600">{msg.pendingAction.subtitle}</div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-100 text-emerald-800 border border-emerald-200">
                            {msg.pendingAction.badge}
                          </span>
                        </div>

                        <div className="p-3.5 space-y-2.5">
                          <div className="grid grid-cols-2 gap-2 text-[11px]">
                            {msg.pendingAction.summaryLines.map((line, i) => (
                              <div key={i} className="bg-gray-50 rounded-lg px-2.5 py-1.5 border border-gray-100">
                                <div className="text-[10px] text-gray-400 font-semibold">{line.label}</div>
                                <div className="font-bold text-gray-900 truncate" title={line.value}>
                                  {line.value}
                                </div>
                              </div>
                            ))}
                          </div>

                          {msg.pendingAction.itemsPreview && msg.pendingAction.itemsPreview.length > 0 && (
                            <div className="border border-gray-200 rounded-xl overflow-hidden">
                              <table className="w-full text-[11px]">
                                <thead className="bg-gray-50 border-b border-gray-200 text-gray-600">
                                  <tr>
                                    <th className="text-left px-2.5 py-1.5 font-bold">Item</th>
                                    <th className="text-right px-2 py-1.5 font-bold">Qty</th>
                                    <th className="text-right px-2.5 py-1.5 font-bold">Total</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                  {msg.pendingAction.itemsPreview.map((it, idx) => (
                                    <tr key={idx}>
                                      <td className="px-2.5 py-1.5 font-medium text-gray-900">
                                        {it.name}
                                        <span className="ml-1 text-[10px] text-gray-400 font-mono">({it.sku})</span>
                                      </td>
                                      <td className="px-2 py-1.5 text-right font-mono">{it.qty}</td>
                                      <td className="px-2.5 py-1.5 text-right font-mono font-bold">
                                        {formatCur(it.total)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}

                          {msg.pendingAction.totalAmount !== undefined && (
                            <div className="flex items-center justify-between pt-1.5 border-t border-gray-100">
                              <span className="font-bold text-gray-600">Total Amount</span>
                              <span className="font-mono font-black text-sm text-emerald-700">
                                {formatCur(msg.pendingAction.totalAmount)}
                              </span>
                            </div>
                          )}

                          {msg.pendingAction.warnings && msg.pendingAction.warnings.length > 0 && (
                            <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] flex items-start gap-1.5">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                              <div>{msg.pendingAction.warnings.join(' ')}</div>
                            </div>
                          )}

                          {msg.actionError && (
                            <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px]">
                              {msg.actionError}
                            </div>
                          )}

                          {/* Action Buttons / Result */}
                          {msg.actionStatus === 'completed' && msg.actionResult ? (
                            <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                              <div className="flex items-center gap-1.5 text-emerald-800 font-bold text-xs">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                <span>Saved Successfully!</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  navigate(msg.actionResult!.route);
                                  onClose();
                                }}
                                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                              >
                                <span>{msg.actionResult.label}</span>
                                <ExternalLink className="w-3 h-3" />
                              </button>
                            </div>
                          ) : msg.actionStatus === 'cancelled' ? (
                            <div className="flex items-center justify-between p-2 rounded-xl bg-gray-100 text-gray-500 text-[11px]">
                              <span>Action cancelled</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setMessages((prev) =>
                                    prev.map((m) => (m.id === msg.id ? { ...m, actionStatus: 'pending' } : m))
                                  );
                                  updateAiMessageAction(msg.id, 'pending', null).catch(() => {});
                                }}
                                className="text-emerald-700 font-bold flex items-center gap-1 hover:underline cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" /> Re-open
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-end gap-2 pt-1">
                              <button
                                type="button"
                                disabled={msg.actionStatus === 'executing'}
                                onClick={() => handleCancelAction(msg.id)}
                                className="px-3 py-1.5 rounded-xl text-gray-600 hover:bg-gray-100 font-bold text-xs disabled:opacity-50 cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={msg.actionStatus === 'executing'}
                                onClick={() => handleConfirmAction(msg.id, msg.pendingAction!)}
                                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs shadow-sm flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                              >
                                {msg.actionStatus === 'executing' ? (
                                  <>
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    <span>Saving...</span>
                                  </>
                                ) : (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>
                                      {msg.pendingAction.kind === 'CREATE_DRAFT_INVOICE'
                                        ? 'Confirm & Create Draft'
                                        : 'Confirm & Save'}
                                    </span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}

              {sending && (
                <div className="flex items-center gap-2 text-xs text-gray-500 bg-white border border-gray-200 rounded-2xl px-3.5 py-2.5 w-fit shadow-2xs">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                  <span>Analyzing ERP data...</span>
                </div>
              )}

              <div ref={bottomRef} />
            </div>

            {/* Footer Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="p-3 border-t border-gray-200 bg-white flex items-center gap-2 shrink-0"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask e.g. 'Summary for Nov 2026' or 'Create draft invoice...'"
                disabled={sending}
                className="flex-1 bg-gray-100 focus:bg-white border border-gray-200 focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-xs outline-none transition-all"
              />
              <button
                type="submit"
                disabled={!input.trim() || sending}
                className="p-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-sm disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default AiAssistantDrawer;
