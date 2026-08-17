"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth/client";

interface CitationSource {
  id: string;
  name: string;
  company: string;
  position: string;
  relationshipType: string;
  notes?: string | null;
  linkedinUrl?: string;
  similarityScore?: number;
  finalUtilityScore?: number;
  notesBoosted?: boolean;
}

interface ChatMessage {
  id: string;
  sender: "user" | "assistant";
  text: string;
  sources?: CitationSource[];
  timestamp: string;
  queryTimeMs?: string;
  unavailable?: boolean;
}

interface CopilotMessage {
  id: string;
  sender: "USER" | "ASSISTANT";
  content: string;
  createdAt: string;
}

export default function ChatPage() {
  const { authFetch } = useAuth();
  const [activeTab, setActiveTab] = useState<"ask" | "reply">("ask");

  // RAG Network Search state
  const [query, setQuery] = useState("");
  const [isAsking, setIsAsking] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "assistant",
      text: "Hello! I am your NetworkPath AI assistant. Ask me anything about your network, such as 'Who works at Google?', 'Who works at BNP?', 'Who can help me with AI?', or 'I need someone for a referral at BNP.'",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);

  // Selected Connection for Person Copilot
  const [selectedPerson, setSelectedPerson] = useState<CitationSource | null>(null);
  const [copilotMessages, setCopilotMessages] = useState<CopilotMessage[]>([]);
  const [copilotInput, setCopilotInput] = useState("");
  const [isCopilotAsking, setIsCopilotAsking] = useState(false);

  // Paste Chat Transcript Modal
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pasteTranscriptText, setPasteTranscriptText] = useState("");
  const [isImportingChat, setIsImportingChat] = useState(false);
  const [pasteSummaryResult, setPasteSummaryResult] = useState<string | null>(null);

  // Open Person Copilot for a connection
  const openCopilotForPerson = async (person: CitationSource) => {
    setSelectedPerson(person);
    setCopilotMessages([]);
    setCopilotInput("");
    setPasteSummaryResult(null);

    // Fetch copilot history for this person
    try {
      const res = await authFetch(`/api/copilot/history?connectionId=${person.id}`);
      if (res.ok) {
        const data = await res.json();
        if (data.conversations && data.conversations.length > 0) {
          const msgs: CopilotMessage[] = [];
          data.conversations.forEach((conv: any) => {
            if (conv.messages) {
              conv.messages.forEach((m: any) => {
                msgs.push({
                  id: m.id,
                  sender: m.sender as "USER" | "ASSISTANT",
                  content: m.content,
                  createdAt: new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                });
              });
            }
          });
          setCopilotMessages(msgs);
        }
      }
    } catch (e) {
      console.warn("Failed to load copilot history:", e);
    }
  };

  // Submit Copilot Message
  const handleCopilotSubmit = async (messageText?: string) => {
    const textToSend = messageText || copilotInput.trim();
    if (!textToSend || !selectedPerson || isCopilotAsking) return;

    const userMsg: CopilotMessage = {
      id: `user-${Date.now()}`,
      sender: "USER",
      content: textToSend,
      createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setCopilotMessages((prev) => [...prev, userMsg]);
    if (!messageText) setCopilotInput("");
    setIsCopilotAsking(true);

    try {
      const res = await authFetch("/api/copilot/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectionId: selectedPerson.id,
          message: textToSend,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const assistantMsg: CopilotMessage = {
          id: `assistant-${Date.now()}`,
          sender: "ASSISTANT",
          content: data.answer || "No response received.",
          createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
        setCopilotMessages((prev) => [...prev, assistantMsg]);
      } else {
        const errData = await res.json().catch(() => ({}));
        let displayError = "Copilot could not generate a response right now. Please try again.";
        if (res.status === 429 || errData.code === "AI_QUOTA_ERROR") {
          displayError = "AI generation quota is temporarily unavailable. Your connection data and conversation history are safe.";
        } else if (errData.error) {
          displayError = errData.error;
        }

        const errorMsg: CopilotMessage = {
          id: `error-${Date.now()}`,
          sender: "ASSISTANT",
          content: `⚠️ ${displayError}`,
          createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
        setCopilotMessages((prev) => [...prev, errorMsg]);
      }
    } catch (err) {
      console.error("Copilot error:", err);
      const errorMsg: CopilotMessage = {
        id: `error-${Date.now()}`,
        sender: "ASSISTANT",
        content: "⚠️ Copilot could not generate a response right now. Please try again.",
        createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setCopilotMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsCopilotAsking(false);
    }
  };

  // Submit Import / Paste Chat
  const handleImportChatSubmit = async () => {
    if (!pasteTranscriptText.trim() || !selectedPerson || isImportingChat) return;
    setIsImportingChat(true);
    setPasteSummaryResult(null);

    try {
      const res = await authFetch("/api/copilot/import-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectionId: selectedPerson.id,
          rawTranscript: pasteTranscriptText.trim(),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setPasteSummaryResult(data.summary);
        setPasteTranscriptText("");

        // Add notice to copilot messages
        const noticeMsg: CopilotMessage = {
          id: `summary-${Date.now()}`,
          sender: "ASSISTANT",
          content: `📌 **Pasted Chat Summary Imported:**\n${data.summary}`,
          createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
        setCopilotMessages((prev) => [...prev, noticeMsg]);
      } else {
        const errData = await res.json().catch(() => ({}));
        setPasteSummaryResult(errData.error || "Failed to import chat transcript. Please try again.");
      }
    } catch (e) {
      console.error("Import chat error:", e);
      setPasteSummaryResult("Failed to import chat transcript. Please try again.");
    } finally {
      setIsImportingChat(false);
    }
  };

  // Handle Main Network Search submission
  const handleAskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || isAsking) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: query.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setChatHistory((prev) => [...prev, userMessage]);
    setQuery("");
    setIsAsking(true);

    try {
      const res = await authFetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userMessage.text }),
      });

      const data = await res.json();

      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        sender: "assistant",
        text: data.answer || "No relevant information found.",
        sources: data.sources || [],
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        queryTimeMs: data.latency?.totalTimeMs,
        unavailable: data.unavailable,
      };

      setChatHistory((prev) => [...prev, assistantMessage]);
    } catch (err: any) {
      console.error("Chat fetch error:", err);
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Ask Network & Person Copilot</h1>
          <p className="text-sm text-gray-400">
            Hybrid network search with local BGE semantic embeddings and Person Copilot context.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center bg-gray-900 border border-gray-800 rounded-lg p-1">
          <button
            onClick={() => setActiveTab("ask")}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
              activeTab === "ask" ? "bg-indigo-600 text-white" : "text-gray-400 hover:text-gray-200"
            }`}
          >
            Network Search
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Network Search Chat Stream */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-4 h-[600px] flex flex-col justify-between">
            {/* Chat Stream */}
            <div className="overflow-y-auto space-y-4 pr-2">
              {chatHistory.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[90%] rounded-xl p-4 ${
                      msg.sender === "user"
                        ? "bg-indigo-600 text-white rounded-br-none"
                        : "bg-gray-800 text-gray-200 border border-gray-700 rounded-bl-none"
                    }`}
                  >
                    <div className="whitespace-pre-wrap text-sm leading-relaxed">{msg.text}</div>

                    {/* Sources & Person Cards */}
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-4 pt-3 border-t border-gray-700 space-y-2">
                        <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                          Retrieved Candidates ({msg.sources.length}):
                        </div>
                        <div className="grid grid-cols-1 gap-2">
                          {msg.sources.map((src) => (
                            <div
                              key={src.id}
                              className="bg-gray-900/80 border border-gray-700 hover:border-indigo-500 rounded-lg p-3 transition-all flex items-center justify-between"
                            >
                              <div>
                                <div className="font-semibold text-white text-sm flex items-center gap-2">
                                  {src.name}
                                  {src.notesBoosted && (
                                    <span className="bg-emerald-950 text-emerald-400 text-[10px] px-2 py-0.5 rounded border border-emerald-800">
                                      Notes Boosted 🌟
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-gray-400">
                                  {src.position} at <span className="text-indigo-300 font-medium">{src.company}</span>
                                </div>
                                {src.notes && (
                                  <div className="text-xs text-gray-300 italic mt-1 bg-gray-950 p-1.5 rounded">
                                    "{src.notes}"
                                  </div>
                                )}
                              </div>
                              <button
                                onClick={() => openCopilotForPerson(src)}
                                className="px-3 py-1.5 bg-indigo-600/30 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/50 rounded-md text-xs font-medium transition-colors"
                              >
                                Open Copilot 💬
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="text-[10px] text-gray-500 mt-1 px-1">{msg.timestamp}</div>
                </div>
              ))}
              {isAsking && (
                <div className="text-xs text-indigo-400 animate-pulse font-mono">
                  Executing Hybrid Network Search & BGE vector retrieval...
                </div>
              )}
            </div>

            {/* Input Box */}
            <form onSubmit={handleAskSubmit} className="mt-4 flex gap-2">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ask about your network (e.g. 'Who works at Google?', 'Who can help me with AI?')"
                className="flex-1 bg-gray-950 border border-gray-800 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                disabled={isAsking || !query.trim()}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
              >
                Search
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Person Copilot Context Panel */}
        <div className="space-y-4">
          {selectedPerson ? (
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex flex-col h-[600px] justify-between">
              {/* Header */}
              <div>
                <div className="flex items-center justify-between border-b border-gray-800 pb-3">
                  <div>
                    <h2 className="text-lg font-bold text-white">{selectedPerson.name}</h2>
                    <p className="text-xs text-indigo-400 font-medium">
                      {selectedPerson.position} at {selectedPerson.company}
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedPerson(null)}
                    className="text-xs text-gray-400 hover:text-white"
                  >
                    Close ✖
                  </button>
                </div>

                {/* Profile Details */}
                <div className="my-3 space-y-2 text-xs">
                  <div className="bg-gray-950 p-2 rounded border border-gray-800">
                    <span className="text-gray-400">Relationship:</span>{" "}
                    <span className="text-gray-200 font-medium">{selectedPerson.relationshipType}</span>
                  </div>
                  {selectedPerson.notes && (
                    <div className="bg-gray-950 p-2 rounded border border-gray-800">
                      <span className="text-gray-400 font-semibold block">User Notes:</span>
                      <span className="text-emerald-300 italic">"{selectedPerson.notes}"</span>
                    </div>
                  )}
                </div>

                {/* Quick Prompts */}
                <div className="flex flex-wrap gap-1.5 mb-3">
                  <button
                    onClick={() => handleCopilotSubmit(`How should I start talking to ${selectedPerson.name}?`)}
                    className="text-[11px] bg-gray-800 hover:bg-indigo-600/40 text-gray-300 px-2.5 py-1 rounded border border-gray-700"
                  >
                    👋 Icebreaker
                  </button>
                  <button
                    onClick={() => handleCopilotSubmit(`I want to ask ${selectedPerson.name} for a referral.`)}
                    className="text-[11px] bg-gray-800 hover:bg-indigo-600/40 text-gray-300 px-2.5 py-1 rounded border border-gray-700"
                  >
                    🚀 Referral Request
                  </button>
                  <button
                    onClick={() => handleCopilotSubmit(`What did ${selectedPerson.name} tell me last time?`)}
                    className="text-[11px] bg-gray-800 hover:bg-indigo-600/40 text-gray-300 px-2.5 py-1 rounded border border-gray-700"
                  >
                    📖 Past History
                  </button>
                  <button
                    onClick={() => setShowPasteModal(true)}
                    className="text-[11px] bg-indigo-950 hover:bg-indigo-900 text-indigo-300 px-2.5 py-1 rounded border border-indigo-700"
                  >
                    📋 Paste Chat Transcript
                  </button>
                </div>
              </div>

              {/* Copilot Chat Stream */}
              <div className="overflow-y-auto flex-1 space-y-3 my-2 pr-1 border-t border-b border-gray-800 py-3">
                {copilotMessages.length === 0 ? (
                  <div className="text-xs text-gray-500 text-center py-8">
                    Ask Person Copilot anything about {selectedPerson.name} or click a quick prompt above.
                  </div>
                ) : (
                  copilotMessages.map((m) => (
                    <div
                      key={m.id}
                      className={`text-xs p-2.5 rounded-lg ${
                        m.sender === "USER"
                          ? "bg-indigo-600 text-white ml-6"
                          : "bg-gray-800 text-gray-200 mr-4 border border-gray-700"
                      }`}
                    >
                      <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
                    </div>
                  ))
                )}
                {isCopilotAsking && (
                  <div className="text-[11px] text-indigo-400 animate-pulse">Generating Copilot advice...</div>
                )}
              </div>

              {/* Copilot Input */}
              <div className="flex gap-2 pt-2">
                <input
                  type="text"
                  value={copilotInput}
                  onChange={(e) => setCopilotInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleCopilotSubmit()}
                  placeholder={`Ask about ${selectedPerson.name}...`}
                  className="flex-1 bg-gray-950 border border-gray-800 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500"
                />
                <button
                  onClick={() => handleCopilotSubmit()}
                  disabled={isCopilotAsking || !copilotInput.trim()}
                  className="px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-medium transition-colors"
                >
                  Send
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-8 h-[600px] flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-indigo-950 border border-indigo-800 flex items-center justify-center text-indigo-400 text-xl font-bold">
                💬
              </div>
              <h3 className="text-white font-semibold text-sm">Person Copilot Workspace</h3>
              <p className="text-xs text-gray-400 max-w-xs leading-relaxed">
                Execute a search on the left and click <span className="text-indigo-400 font-medium">"Open Copilot 💬"</span> on any connection card to open personalized outreach advice, notes history, and paste chat summaries.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Paste Chat Transcript Modal */}
      {showPasteModal && selectedPerson && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-gray-900 border border-gray-800 rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-800 pb-3">
              <h3 className="text-white font-bold text-base">Import / Paste Chat Transcript</h3>
              <button onClick={() => setShowPasteModal(false)} className="text-gray-400 hover:text-white text-sm">
                ✕
              </button>
            </div>

            <p className="text-xs text-gray-400">
              Paste an old conversation transcript with <span className="text-indigo-300 font-medium">{selectedPerson.name}</span>. NetworkPath will preserve the original text, summarize commitments, and update relationship context.
            </p>

            <textarea
              value={pasteTranscriptText}
              onChange={(e) => setPasteTranscriptText(e.target.value)}
              rows={6}
              placeholder={`Rahul: Hey Ved! Send over your resume and job ID.\nVed: Thanks Rahul! Appreciate it.`}
              className="w-full bg-gray-950 border border-gray-800 rounded-lg p-3 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500 font-mono"
            />

            {pasteSummaryResult && (
              <div className="bg-emerald-950/50 border border-emerald-800 p-3 rounded text-xs text-emerald-300 space-y-1">
                <div className="font-semibold">Import Successful!</div>
                <div>{pasteSummaryResult}</div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowPasteModal(false)}
                className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg text-xs font-medium"
              >
                Done
              </button>
              <button
                onClick={handleImportChatSubmit}
                disabled={isImportingChat || !pasteTranscriptText.trim()}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-medium disabled:opacity-50"
              >
                {isImportingChat ? "Processing..." : "Import & Summarize"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
