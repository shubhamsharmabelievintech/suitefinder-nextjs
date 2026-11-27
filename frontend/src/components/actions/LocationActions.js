"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { startPageLoader, withLoader } from "@/components/common/SearchLoader";
import { Alert, MessageDialog, MoreOptions, TourDialog, TourSuccess, UnclaimedNotice } from "./Dialogs";

// Follow, Message, Request Offer and Book Tour of every place that shows a location: the location page, the listing
// cards and the side panel. The rules are those of the theme (footer.php); the work happens in the backend.

export const PRO_NOTE = "Works only for beauty professionals.";
const GENERIC = "Something went wrong!! Please try again!";
const SAVED_LIST = "/edit-professional-profile?tab=save";
const INBOX = "/edit-professional-profile?tab=message";

const Context = createContext(null);
export const useLocationActions = () => useContext(Context);

async function post(action, body) {
  try {
    const response = await fetch(`/api/actions/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await response.json().catch(() => ({}));
    return response.ok ? { data } : { error: data.message || GENERIC, status: response.status };
  } catch {
    return { error: GENERIC };
  }
}

function leave(path) {
  startPageLoader();
  window.location.assign(path);
}

export function LocationActionsProvider({ children }) {
  const { user, ready, openLogin, refresh } = useAuth();
  const professional = user?.role === "professional";
  const [states, setStates] = useState({}); // location id -> button states learnt in the browser
  const [dialog, setDialog] = useState(null);
  const known = useRef({});
  const wanted = useRef(new Set());
  const timer = useRef(null);
  const running = useRef(new Set()); // one action per location at a time, so a double click cannot repeat it
  const close = useCallback(() => setDialog(null), []);

  const learn = useCallback((found) => {
    Object.assign(known.current, found);
    setStates((current) => ({ ...current, ...found }));
  }, []);

  /** Asks for the button states of cards; requests made in the same moment are sent together. */
  const want = useCallback(
    (id) => {
      if (known.current[id]) return;
      wanted.current.add(id);
      clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        const ids = [...wanted.current];
        wanted.current.clear();
        for (let at = 0; at < ids.length; at += 60) {
          const { data } = await post("state", { ids: ids.slice(at, at + 60) });
          if (data) learn(data.states);
        }
      }, 50);
    },
    [learn],
  );

  /** Sends an action; returns an error text or "". */
  const perform = useCallback(
    async (action, id, extra) => {
      if (running.current.has(id)) return "";
      running.current.add(id);
      const result = await withLoader(post(action, { locationId: id, ...extra }));
      running.current.delete(id);
      if (result.status === 401) refresh(); // the session has ended
      if (result.error) return result.error;
      // "justRequested": the theme writes "Reserved" until the page is loaded again
      learn({ [id]: { ...result.data.viewer, justRequested: action === "offer" || known.current[id]?.justRequested } });
      return "";
    },
    [learn, refresh],
  );

  const proceed = useCallback(
    async (kind, target) => {
      const { id } = target;
      if (kind === "message") {
        return setDialog({
          type: "message",
          send: async (message) => {
            const error = await perform("message", id, { message });
            if (!error) setDialog({ type: "sent" });
            return error;
          },
        });
      }
      if (kind === "tour") {
        return setDialog({
          type: "tour",
          name: target.name,
          send: async (dates) => {
            const error = await perform("tour", id, { dates });
            if (!error) setDialog({ type: "toured" });
            return error;
          },
        });
      }
      setDialog(null);
      const error = await perform(kind, id);
      if (error) setDialog({ type: "warning", text: error });
    },
    [perform],
  );

  /**
   * A click on Follow, Message, Offer or Tour. target: { id, name, inbox, viewer (states of the server, if any),
   * unclaimed (listing and side panel show a notice first for locations that have not joined) }.
   */
  const run = useCallback(
    async (kind, target) => {
      if (!user) return openLogin();
      if (!professional) {
        return setDialog({ type: "warning", text: kind === "message" || kind === "offer" ? "you are not a professional user!" : PRO_NOTE });
      }
      let viewer = known.current[target.id] ?? target.viewer;
      if (!viewer) {
        // the states are not here yet: without them "Follow" could remove a saved location
        const { data, error } = await withLoader(post("state", { ids: [target.id] }));
        if (error) return setDialog({ type: "warning", text: error });
        learn(data.states);
        viewer = data.states[target.id];
      }
      if (kind === "follow" && viewer?.following) return leave(SAVED_LIST);
      if (kind === "offer" && viewer?.pricingRequested) return leave(target.inbox);
      if (kind === "tour" && viewer?.tourRequested) return leave(target.inbox);
      if (target.unclaimed) return setDialog({ type: "unclaimed", send: () => proceed(kind, target) });
      return proceed(kind, target);
    },
    [user, professional, openLogin, learn, proceed],
  );

  const more = useCallback(
    (target) => {
      if (!user) return openLogin();
      if (!professional) return setDialog({ type: "warning", text: PRO_NOTE });
      setDialog({ type: "more", target });
    },
    [user, professional, openLogin],
  );

  const value = useMemo(() => ({ states, run, more, want, ready, professional }), [states, run, more, want, ready, professional]);

  return (
    <Context.Provider value={value}>
      {children}
      {dialog?.type === "warning" && <Alert text={dialog.text} onClose={close} />}
      {dialog?.type === "sent" && (
        <Alert
          icon="success"
          text="Your message has been sent. To view your message or send a follow-up, go to your Inbox."
          cancel="Go to Inbox"
          onCancel={() => leave(INBOX)}
          onClose={close}
        />
      )}
      {dialog?.type === "unclaimed" && <UnclaimedNotice onSend={dialog.send} onClose={close} />}
      {dialog?.type === "message" && <MessageDialog send={dialog.send} onClose={close} />}
      {dialog?.type === "tour" && <TourDialog name={dialog.name} send={dialog.send} onClose={close} />}
      {dialog?.type === "toured" && <TourSuccess onClose={close} />}
      {dialog?.type === "more" && (
        <MoreOptions viewer={states[dialog.target.id] ?? dialog.target.viewer} onClose={close} onPick={(kind) => (setDialog(null), run(kind, dialog.target))} />
      )}
    </Context.Provider>
  );
}

/** The button states of one location; with fetch=true they are asked for (listing cards). */
export function useLocationState(id, initial, { fetch = false } = {}) {
  const { states, want, professional } = useLocationActions();
  useEffect(() => {
    if (fetch && professional) want(id);
  }, [fetch, professional, want, id]);
  return states[id] ?? initial ?? null;
}

/** Counts a view of a location after five seconds, as the theme does. */
export function useViewCount(id) {
  useEffect(() => {
    const timer = setTimeout(() => post("view", { locationId: id }), 5000);
    return () => clearTimeout(timer);
  }, [id]);
}

export function ViewCounter({ id }) {
  useViewCount(id);
  return null;
}
