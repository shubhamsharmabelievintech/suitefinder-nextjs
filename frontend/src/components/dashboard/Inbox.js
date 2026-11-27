"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { dashboardRequest } from "./api";

// "Inbox" tab, as the theme's chat (messaging/inbox.php): conversations on the left, the open one on the right;
// on phones the conversation slides over the list. New messages are fetched every 20 seconds.

const REFRESH = 20000;
const IMG = "/theme/inbox";
const ICONS = { Following: "like.png", "Tour Requested": "hand.png", "Offer Requested": "offer.svg" };
const phone = () => window.matchMedia("(max-width: 767px)").matches;

const Avatar = ({ name, className = "" }) => (
  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-suitegreen bg-white text-lg font-semibold text-suitegreen uppercase ${className}`} aria-hidden="true">
    {name.trim().charAt(0)}
  </span>
);

function Empty() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
      {/* the theme's picture (no-messages-graphic.png) is not in the local copy */}
      <i className="fa-regular fa-comments text-7xl text-suitemedgrey/40" aria-hidden="true" />
      <h2 className="font-sans text-2xl font-bold text-suitemedgrey capitalize opacity-70">No Messages, Yet</h2>
      <p className="text-sm text-suitemedgrey">{"Looks like you haven't initiated the conversation"}</p>
    </div>
  );
}

function Message({ message, name }) {
  return (
    <>
      {(message.time || message.trigger) && (
        <li className="flex items-center justify-center gap-4">
          <span className="w-full max-w-36 border-t border-suitemedgrey/30" />
          <span className="flex shrink-0 flex-col items-center gap-1">
            {message.time && <span className="rounded-[3px] bg-suitelightgray p-1 text-[10px] leading-[10px] font-medium whitespace-nowrap text-suitemedgrey uppercase">{message.time}</span>}
            {message.trigger && (
              <span className="flex items-center gap-1 rounded-[3px] bg-suitelightgray p-1 text-[10px] leading-[10px] font-medium whitespace-nowrap text-suitemedgrey uppercase">
                <img src={`${IMG}/${ICONS[message.trigger]}`} alt="" width="14" height="14" />
                {message.trigger}
              </span>
            )}
          </span>
          <span className="w-full max-w-36 border-t border-suitemedgrey/30" />
        </li>
      )}
      {message.html && (
        <li className={`flex max-w-full gap-3 pt-2 ${message.mine ? "flex-row-reverse self-end" : "self-start"}`}>
          {!message.mine && <Avatar name={name} />}
          {/* the HTML is cleaned by the backend */}
          <div
            className={`max-w-[85%] overflow-hidden rounded-lg px-4 py-3 text-sm break-words whitespace-pre-wrap [&_a]:underline [&_p]:mb-1 ${
              message.mine ? "rounded-tr-none bg-suitegreen text-white" : "rounded-tl-none bg-suitelightgray text-suitecharcoal"
            }`}
            dangerouslySetInnerHTML={{ __html: message.html }}
          />
        </li>
      )}
    </>
  );
}

export default function Inbox({ locationId }) {
  const [threads, setThreads] = useState(null);
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState(0);
  const [chat, setChat] = useState(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const current = useRef(0); // answers of an earlier conversation are ignored
  const log = useRef(null);

  const loadList = useCallback(async () => {
    const { data, error } = await dashboardRequest("dashboard/inbox", undefined, { quiet: true });
    if (error) setError(error);
    else setThreads(data.threads);
    return data?.threads;
  }, []);

  const open = useCallback(
    async (id, { quiet = false } = {}) => {
      if (!quiet) {
        current.current = id;
        setOpenId(id);
        setChat(null);
        setDraft("");
        setError("");
      }
      const result = await dashboardRequest(`dashboard/inbox/${id}/open`, {}, { quiet });
      if (current.current !== id) return;
      if (result.error) {
        if (!quiet) setError(result.error);
        return;
      }
      setChat(result.data);
      setThreads((list) => list?.map((thread) => (thread.locationId === id ? { ...thread, unread: 0 } : thread)) ?? list);
    },
    [],
  );

  // first load: the conversation of the address, otherwise on larger screens the first one
  useEffect(() => {
    const timer = setTimeout(async () => {
      const list = await loadList();
      const first = locationId || (!phone() && list?.[0]?.locationId);
      if (first) open(first);
    }, 0);
    return () => clearTimeout(timer);
  }, [locationId, loadList, open]);

  useEffect(() => {
    const timer = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      if (current.current) await open(current.current, { quiet: true });
      loadList();
    }, REFRESH);
    return () => clearInterval(timer);
  }, [loadList, open]);

  // newest message in sight
  const count = chat?.messages.length ?? 0;
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [openId, count]);

  const close = () => {
    current.current = 0;
    setOpenId(0);
    setChat(null);
  };

  const send = async (event) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || sending) return;
    const id = openId;
    setSending(true);
    const result = await dashboardRequest(`dashboard/inbox/${id}`, { message }, { quiet: true });
    setSending(false);
    if (current.current !== id) return;
    if (result.error) return setError(result.error);
    setError("");
    setDraft("");
    setChat(result.data);
    loadList();
  };

  if (!threads) {
    return (
      <p className="text-suitemedgrey" role={error ? "alert" : "status"}>
        {error || "Loading..."}
      </p>
    );
  }

  const query = search.trim().toLowerCase();
  const starting = threads.filter((thread) => thread.name.toLowerCase().startsWith(query));
  const shown = starting.length ? starting : threads.filter((thread) => thread.name.toLowerCase().includes(query));

  if (!threads.length && !openId) {
    return (
      <div className="h-[360px] rounded-lg bg-white shadow-sm">
        <Empty />
      </div>
    );
  }

  return (
    <div className="flex overflow-hidden rounded-lg bg-white shadow-sm md:h-[600px]">
      <div className="flex w-full flex-col bg-suitelightgray/60 pt-4 md:w-[300px] md:shrink-0">
        <div className="px-4">
          <input type="search" aria-label="Search conversations" placeholder="Search..." value={search} onChange={(event) => setSearch(event.target.value)} className="w-full rounded-md bg-white px-4 py-3 text-sm text-suitecharcoal shadow-sm outline-none" />
        </div>
        <ul className="mt-3 flex-1 overflow-y-auto" aria-label="Conversations">
          {!shown.length && <li className="p-4 text-center text-lg text-suitemedgrey">No results matching your query.</li>}
          {shown.map((thread) => {
            const active = thread.locationId === openId;
            return (
              <li key={thread.locationId} className="border-b border-suitemedgrey/30 last:border-b-0">
                <button type="button" onClick={() => open(thread.locationId)} aria-current={active} className={`flex w-full items-start gap-2 px-4 py-4 text-left ${active ? "md:bg-suitegreen md:text-white" : "hover:bg-suitegreen/10"}`}>
                  <Avatar name={thread.name} />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-base font-semibold capitalize ${thread.unread ? "text-suitegreen" : "text-suitecharcoal"} ${active ? "md:text-white" : ""}`}>{thread.name}</span>
                    {thread.unread > 0 && <span className={`block truncate text-xs font-medium text-suitemedgrey ${active ? "md:text-white" : ""}`}>{thread.preview}</span>}
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    <span className={`text-[10px] whitespace-nowrap text-suitemedgrey uppercase ${active ? "md:text-white" : ""}`}>{thread.time}</span>
                    {thread.unread > 0 && (
                      <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-suitegreen px-1 text-xs font-semibold text-white" aria-label={`${thread.unread} unread`}>
                        {thread.unread}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <section aria-label="Conversation" className={`min-w-0 flex-1 flex-col bg-white ${openId ? "flex max-md:fixed max-md:inset-0 max-md:z-[600]" : "hidden md:flex"}`}>
        {!openId && <Empty />}
        {openId > 0 && (
          <>
            <div className="flex items-center gap-3 border-b border-suitemedgrey/30 px-4 py-3">
              <button type="button" onClick={close} className="text-xl text-suitegreen md:hidden" aria-label="Back to conversations">
                <i className="fa-solid fa-arrow-left" aria-hidden="true" />
              </button>
              {chat && <Avatar name={chat.name} />}
              {chat?.url ? (
                <Link href={chat.url} className="truncate text-lg font-medium text-suitecharcoal capitalize">
                  {chat.name}
                </Link>
              ) : (
                <h2 className="truncate font-sans text-lg font-medium text-suitecharcoal capitalize">{chat?.name ?? ""}</h2>
              )}
            </div>
            <ul ref={log} className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-6" aria-live="polite">
              {!chat && !error && <li className="text-center text-suitemedgrey">Loading...</li>}
              {chat?.messages.map((message) => (
                <Message key={message.id} message={message} name={chat.name} />
              ))}
            </ul>
            {error && (
              <p className="px-4 text-sm text-red-600" role="alert">
                {error}
              </p>
            )}
            {chat && (
              <form onSubmit={send} className="flex items-end gap-3 p-3">
                <textarea
                  aria-label="Type your message"
                  placeholder="Type your message..."
                  rows={1}
                  maxLength={5000}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey && !phone()) send(event);
                  }}
                  className="max-h-32 min-h-10 flex-1 resize-y rounded-md px-3 py-2 text-sm text-suitecharcoal ring-1 ring-suitemedgrey/30 outline-none focus:ring-suitegreen"
                />
                <button type="submit" disabled={sending || !draft.trim()} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-suitegreen text-white disabled:opacity-60" aria-label="Send">
                  <i className="fa-regular fa-paper-plane" aria-hidden="true" />
                </button>
              </form>
            )}
          </>
        )}
      </section>
    </div>
  );
}
