// A mic button that types what is said. Uses the browser's own speech recognition (Chrome, Edge, Safari),
// which sends the audio to the browser maker's speech service; the privacy notice says so.
import { useEffect, useRef, useState } from "react";
import { Button, useToast } from "@chakra-ui/react";

const Speech = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);

// With `whole`, everything said is handed over once, when listening ends, one line per pause.
export default function VoiceType({ onText, whole = false, label = "Speak", ...button }) {
  const [on, setOn] = useState(false);
  const active = useRef(null);
  const latest = useRef(onText);
  latest.current = onText;
  const toast = useToast();
  // leaving the screen (or the patient) throws away what was not yet handed over
  useEffect(() => () => { latest.current = null; active.current?.abort(); }, []);
  if (!Speech) return null;

  const start = () => {
    const r = new Speech();
    r.lang = "en-IN";
    r.continuous = true;
    const heard = [];
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) {
        const said = e.results[i][0].transcript.trim();
        if (whole) heard.push(said); else latest.current?.(said);
      }
    };
    r.onerror = (e) => { if (e.error !== "aborted" && e.error !== "no-speech") toast({ title: e.error === "not-allowed" ? "Allow the microphone for this site" : "Voice typing stopped. Try again.", status: "warning" }); };
    r.onend = () => { setOn(false); if (whole && heard.length) latest.current?.(heard.join("\n")); };
    active.current = r;
    r.start();
    setOn(true);
  };

  return (
    <Button size="xs" variant={on ? "solid" : "outline"} colorScheme={on ? "red" : "gray"} mb={1} {...button}
      type="button" onClick={() => (on ? active.current.stop() : start())}>
      {on ? "■ Stop" : `🎙 ${label}`}
    </Button>
  );
}
