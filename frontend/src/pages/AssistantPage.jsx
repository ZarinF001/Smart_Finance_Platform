import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles, TrendingUp, Loader2, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import Card from '../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';
import assistantService from '../services/assistantService.js';
import { formatBDT, getMonthName } from '../utils/currency.js';
import notify from '../utils/notify.js';

const starterMessages = [
  'Summarize my spending so far this month',
  'Predict my total expenses for this month',
  'Which category has the highest predicted spending?',
  'Compare my forecast with my budget',
  'How much income have I recorded this month?',
  'Add an expense of ৳500 for Food & Dining',
  'Add an income of ৳10,000 for Salary',
  'Add an expense of ৳250 for Transportation',
];

export const AssistantPage = () => {
  const [forecast, setForecast] = useState(null);
  const [forecastError, setForecastError] = useState('');
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState('');
  const [pendingAction, setPendingAction] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const bottomRef = useRef(null);

  const loadForecast = useCallback(async () => {
    try {
      setForecast(await assistantService.getForecast());
      setForecastError('');
    } catch (error) {
      setForecastError(error.message || 'Could not load the expense forecast.');
    }
  }, []);

  useEffect(() => { loadForecast(); }, [loadForecast]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, pendingAction]);

  const sendMessage = async (event, suggestedMessage) => {
    if (event) event.preventDefault();
    const text = (suggestedMessage || message).trim();
    if (!text || isSending) return;

    const history = messages
      .filter((entry) => entry.role === 'user' || entry.role === 'assistant')
      .slice(-8)
      .map(({ role, text: oldText }) => ({ role, text: oldText }));
    setMessages((current) => [...current, { role: 'user', text }]);
    setMessage('');
    setPendingAction(null);
    setIsSending(true);

    try {
      const result = await assistantService.chat({ message: text, history, dataUseConsent: true });
      setMessages((current) => [...current, { role: 'assistant', text: result.reply }]);
      setPendingAction(result.pendingAction || null);
    } catch (error) {
      notify.error(error.message || 'Could not contact the AI assistant.');
      setMessages((current) => [...current, { role: 'assistant', text: error.message || 'Could not contact the AI assistant. Please try again.' }]);
    } finally {
      setIsSending(false);
    }
  };

  const confirmAction = async () => {
    if (!pendingAction || isConfirming) return;
    setIsConfirming(true);
    try {
      const result = await assistantService.confirmTransaction(pendingAction, true);
      const label = result.type === 'EXPENSE' ? 'Expense' : 'Income';
      setMessages((current) => [...current, { role: 'assistant', text: `${label} saved: ${formatBDT(result.record.amount)} for ${result.record.category}.` }]);
      setPendingAction(null);
      notify.success(`${label} added successfully`);
      await loadForecast();
    } catch (error) {
      notify.error(error.message || 'Could not save this entry.');
    } finally {
      setIsConfirming(false);
    }
  };

  const cancelAction = () => {
    setPendingAction(null);
    setMessages((current) => [...current, { role: 'assistant', text: 'Entry cancelled. Nothing was saved.' }]);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <header className="flex items-center gap-3">
        <span className="p-2 rounded-lg bg-brand-50 text-brand-700 border border-brand-100"><Bot className="w-5 h-5" /></span>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">AI Finance Assistant</h1>
          <p className="text-sm text-slate-500">Expense forecast and simple finance questions</p>
        </div>
      </header>

      <Card className="border-brand-100" bodyClassName="p-4 sm:p-5">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="w-4 h-4 text-brand-600" />
          <h2 className="font-semibold text-slate-900">Month-end expense forecast</h2>
          {forecast && <span className="text-xs text-slate-500">{getMonthName(forecast.month)} {forecast.year}</span>}
        </div>
        {forecastError ? <p className="text-sm text-rose-600">{forecastError}</p> : !forecast ? (
          <div className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="w-4 h-4 animate-spin" />Loading forecast…</div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Spent so far</p><p className="font-bold mt-1">{formatBDT(forecast.actualSpent)}</p></div>
              <div className="rounded-lg bg-brand-50 p-3"><p className="text-xs text-slate-500">Predicted total</p><p className="font-bold mt-1 text-brand-700">{formatBDT(forecast.predictedTotal)}</p></div>
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Forecast remaining</p><p className="font-bold mt-1">{formatBDT(forecast.forecastRemaining)}</p></div>
              <div className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">Budget limit</p><p className="font-bold mt-1">{formatBDT(forecast.budgetLimit)}</p></div>
            </div>
            <p className="text-xs text-slate-500 mt-3">Estimate based on the last three complete months and current spending pace. It is not a guarantee.</p>
            {forecast.categories.length > 0 && <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
              {forecast.categories.slice(0, 5).map((item) => <div key={item.category} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="text-slate-700">{item.category} <span className="text-xs text-slate-400">({item.confidence.toLowerCase()} confidence)</span></span>
                <span className="font-semibold text-slate-900">{formatBDT(item.predictedTotal)}</span>
              </div>)}
            </div>}
          </>
        )}
      </Card>

      <Card title="Chat with your finance assistant" subtitle="Ask about your forecast, spending, or prepare an income/expense entry." bodyClassName="p-0">
        <div className="p-4 sm:p-5 min-h-64 max-h-[28rem] overflow-y-auto space-y-3" aria-live="polite">
          {messages.length === 0 && <div className="text-center py-6">
            <Sparkles className="w-7 h-7 mx-auto text-brand-500 mb-2" />
            <p className="text-sm text-slate-600">Choose a quick prompt below, or ask your own question.</p>
          </div>}
          {messages.map((entry, index) => <div key={`${entry.role}-${index}`} className={`flex ${entry.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm whitespace-pre-wrap ${entry.role === 'user' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-800'}`}>{entry.text}</div>
          </div>)}
          {isSending && <div className="flex items-center gap-2 text-xs text-slate-500"><Loader2 className="w-4 h-4 animate-spin" />Thinking…</div>}
          {pendingAction && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-900"><AlertTriangle className="w-4 h-4" />Review before saving</div>
            <div className="grid grid-cols-2 gap-2 text-sm text-slate-700">
              <span>Type</span><strong>{pendingAction.type}</strong><span>Amount</span><strong>{formatBDT(pendingAction.data.amount)}</strong><span>Category</span><strong>{pendingAction.data.category}</strong>
              {pendingAction.data.description && <><span>Description</span><strong>{pendingAction.data.description}</strong></>}
              {pendingAction.data.date && <><span>Date</span><strong>{pendingAction.data.date}</strong></>}
            </div>
            <div className="flex gap-2"><Button size="sm" onClick={confirmAction} loading={isConfirming} iconLeft={CheckCircle2}>Confirm and save</Button><Button size="sm" variant="outline" onClick={cancelAction} disabled={isConfirming} iconLeft={XCircle}>Cancel</Button></div>
          </div>}
          <div className="flex flex-wrap gap-2 pt-2">
            {starterMessages.map((suggestion) => <button key={suggestion} type="button" onClick={() => setMessage(suggestion)} className="text-xs px-3 py-2 rounded-full border border-slate-200 text-slate-600 hover:bg-brand-50 hover:border-brand-200">{suggestion}</button>)}
          </div>
          <div ref={bottomRef} />
        </div>
        <div className="border-t border-slate-100 p-4 sm:p-5 space-y-3">
        
          <form onSubmit={sendMessage} className="flex gap-2">
            <input value={message} onChange={(event) => setMessage(event.target.value)} maxLength={2000} placeholder="Ask about your spending or enter a transaction…" className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
            <Button type="submit" disabled={isSending || !message.trim()} loading={isSending} iconLeft={Send}>Send</Button>
          </form>
        </div>
      </Card>
    </div>
  );
};

export default AssistantPage;