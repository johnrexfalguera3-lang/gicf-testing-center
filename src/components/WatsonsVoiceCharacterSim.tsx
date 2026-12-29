import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LiveAttemptState,
  WATSONS_HOLD_SPIEL_SNIPPET,
  WATSONS_PRE_CLOSE_SNIPPET,
  WATSONS_TELECONSULT_SNIPPET,
  WatsonsScenario,
} from '../data/watsonsSimulations';

interface TranscriptEntry {
  id: string;
  speaker: 'Customer' | 'Agent' | 'System';
  text: string;
  mood?: 'calm' | 'impatient' | 'relieved';
}

type ResolutionStage =
  | 'verification'
  | 'checking_order'
  | 'teleconsult_check'
  | 'closing'
  | 'resolved';

type AnimeReaction = 'sparkle' | 'shy' | 'surprised' | 'headpat';
type OutfitMode = 'watsons' | 'casual';

interface WatsonsVoiceCharacterSimProps {
  scenario: WatsonsScenario;
  attempt: LiveAttemptState;
  onUpdateAttempt: (patch: Partial<LiveAttemptState>) => void;
  onAppendDraftReply: (
    text: string,
    flags?: Partial<
      Pick<
        LiveAttemptState,
        'secondHoldSpielSent' | 'preClosingSent' | 'teleconsultIncluded'
      >
    >
  ) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
  message?: string;
}

type SpeechRecognitionInstance = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives?: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
};

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

const ANIME_REACTIONS: {
  type: AnimeReaction;
  bubble: string;
  spoken: string;
}[] = [
  {
    type: 'sparkle',
    bubble: 'Hai! Listening~ ✨',
    spoken: 'Hai! I am right here!',
  },
  {
    type: 'shy',
    bubble: 'E-eh?! N-no poking my headset! 😳',
    spoken: 'Hey, watch the headset!',
  },
  {
    type: 'headpat',
    bubble: 'Ehehe~ headpats boost my QA mood! ♡',
    spoken: 'Hehe, thank you!',
  },
  {
    type: 'surprised',
    bubble: 'Waaah! Ready for WTC updates! ⚡',
    spoken: 'Whoa, ready for your update!',
  },
];

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function formatSpeechError(code?: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission blocked. Allow mic access in browser site settings and reload.';
    case 'audio-capture':
      return 'No active microphone detected. Check your OS input device selection.';
    case 'network':
      return 'Speech recognition network error. Check connection or try typing.';
    case 'no-speech':
      return 'No speech detected. Speak closer to the mic or click Speak (Mic) again.';
    case 'aborted':
      return 'Speech capture stopped.';
    default:
      return code ? `Speech error: ${code}` : 'Unable to capture speech.';
  }
}

function CallerCharacterAvatar({
  mood,
  isSpeaking,
  callConnected,
  outfit,
  reaction,
  reactionCount,
  comboCount,
  onAvatarClick,
}: {
  mood: 'calm' | 'impatient' | 'relieved';
  isSpeaking: boolean;
  callConnected: boolean;
  outfit: OutfitMode;
  reaction: AnimeReaction | null;
  reactionCount: number;
  comboCount: number;
  onAvatarClick: () => void;
}) {
  const [isBlinking, setIsBlinking] = useState(false);

  useEffect(() => {
    let timeoutId: number | undefined;
    const scheduleBlink = () => {
      const delay = 2200 + Math.floor(Math.random() * 2600);
      timeoutId = window.setTimeout(() => {
        setIsBlinking(true);
        window.setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 150);
      }, delay);
    };
    scheduleBlink();
    return () => window.clearTimeout(timeoutId);
  }, []);

  const shirtColor =
    outfit === 'watsons'
      ? mood === 'impatient'
        ? '#0f766e'
        : '#00a19b'
      : mood === 'impatient'
      ? '#d97706'
      : mood === 'relieved'
      ? '#059669'
      : '#6b3be0';

  const showBlush =
    reaction === 'shy' ||
    reaction === 'headpat' ||
    mood === 'relieved' ||
    comboCount >= 3;
  const showSweatDrop =
    mood === 'impatient' || reaction === 'surprised' || comboCount >= 5;
  const hairActive = Boolean(reaction) || isSpeaking || comboCount >= 2;

  return (
    <button
      type="button"
      onClick={onAvatarClick}
      title="Click me for anime reactions & combos!"
      aria-label="Interact with AI caller character"
      className={`group relative h-24 w-24 shrink-0 rounded-2xl bg-gradient-to-b from-white/95 via-fuchsia-50/90 to-purple-100/95 border border-white shadow-sm overflow-hidden flex items-end justify-center cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-90 ${
        reaction ? 'ring-2 ring-fuchsia-400/80' : ''
      }`}
    >
      <style>{`
        @keyframes animeFloat {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-3px) rotate(0.8deg); }
        }
        @keyframes animeTalkBounce {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-2.5px) scale(1.02); }
        }
        @keyframes animeHop {
          0% { transform: translateY(0) scale(1); }
          35% { transform: translateY(-7px) scale(1.05, 0.96); }
          70% { transform: translateY(1px) scale(0.97, 1.03); }
          100% { transform: translateY(0) scale(1); }
        }
        @keyframes hairSwayLeft {
          0%, 100% { transform: rotate(0deg); }
          50% { transform: rotate(4.5deg); }
        }
        @keyframes hairSwayRight {
          0%, 100% { transform: rotate(0deg); }
          50% { transform: rotate(-4.5deg); }
        }
        .anime-idle { animation: animeFloat 2.8s ease-in-out infinite; transform-origin: 48px 70px; }
        .anime-talk { animation: animeTalkBounce 0.32s ease-in-out infinite; transform-origin: 48px 70px; }
        .anime-hop { animation: animeHop 0.45s cubic-bezier(0.22, 1, 0.36, 1); transform-origin: 48px 70px; }
        .hair-left { transform-origin: 35px 33px; }
        .hair-right { transform-origin: 60px 33px; }
        .hair-sway-idle .hair-left { animation: hairSwayLeft 3.1s ease-in-out infinite; }
        .hair-sway-idle .hair-right { animation: hairSwayRight 3.1s ease-in-out infinite; }
        .hair-sway-fast .hair-left { animation: hairSwayLeft 0.75s ease-in-out infinite; }
        .hair-sway-fast .hair-right { animation: hairSwayRight 0.75s ease-in-out infinite; }
      `}</style>

      <svg
        key={reaction ? `${reaction}-${reactionCount}` : 'idle'}
        viewBox="0 0 96 96"
        className={`w-full h-full ${hairActive ? 'hair-sway-fast' : 'hair-sway-idle'} ${
          reaction ? 'anime-hop' : isSpeaking ? 'anime-talk' : 'anime-idle'
        }`}
        role="img"
        aria-label={`AI caller character (${mood}, ${outfit} outfit)`}
      >
        {/* Sparkles */}
        {(reaction === 'sparkle' ||
          reaction === 'headpat' ||
          mood === 'relieved' ||
          comboCount >= 3) && (
          <g fill="#a855f7" opacity="0.9">
            <path d="M16 22 L18 27 L23 29 L18 31 L16 36 L14 31 L9 29 L14 27 Z" />
            <path d="M81 19 L82.5 23 L86.5 24.5 L82.5 26 L81 30 L79.5 26 L75.5 24.5 L79.5 23 Z" />
          </g>
        )}

        {/* Back hair */}
        <path
          d="M26 42 C25 60, 27 72, 33 78 L63 78 C69 72, 71 60, 70 42 Z"
          fill="#1e1b4b"
        />

        {/* Shoulders / Outfit */}
        <path
          d="M16 96 C20 71, 34 64, 48 64 C62 64, 76 71, 80 96 Z"
          fill={shirtColor}
        />

        {outfit === 'watsons' ? (
          <>
            {/* Watsons crisp white collar + teal tie/lanyard */}
            <polygon points="37,65 48,77 40,84" fill="#ffffff" />
            <polygon points="59,65 48,77 56,84" fill="#ffffff" />
            <rect x="45.5" y="72" width="5" height="24" rx="2" fill="#0f766e" />
            <circle cx="48" cy="74" r="3" fill="#fef08a" />
          </>
        ) : (
          <>
            {/* Casual hoodie drawstrings */}
            <path
              d="M36 65 Q48 75 60 65"
              fill="none"
              stroke="#fdf4ff"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <line
              x1="42"
              y1="72"
              x2="42"
              y2="87"
              stroke="#ffffff"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <line
              x1="54"
              y1="72"
              x2="54"
              y2="87"
              stroke="#ffffff"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Headset band */}
        <path
          d="M22 47 C22 25, 34 15, 48 15 C62 15, 74 25, 74 47"
          fill="none"
          stroke="#0f172a"
          strokeWidth="4.5"
          strokeLinecap="round"
        />

        {/* Head */}
        <circle cx="48" cy="46" r="20" fill="#f3c6a5" />

        {/* Anime hair crown + swaying side locks */}
        <path
          d="M28 44 C28 27, 40 20, 52 21 C63 22, 68 31, 68 44 C64 36, 56 33, 44 35 C37 36, 32 40, 28 44 Z"
          fill="#1e1b4b"
        />
        <g className="hair-left">
          <path
            d="M33 34 C29 45, 29 56, 33 63 C36 56, 37 46, 37 35 Z"
            fill="#1e1b4b"
          />
        </g>
        <g className="hair-right">
          <path
            d="M62 34 C66 45, 66 56, 62 63 C59 56, 58 46, 58 35 Z"
            fill="#1e1b4b"
          />
        </g>
        <path
          d="M48 34 L49 45"
          stroke="#1e1b4b"
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* Headset mic */}
        <circle cx="22" cy="48" r="5" fill="#1e293b" />
        <path
          d="M23 52 C27 61, 36 63, 42 61"
          fill="none"
          stroke="#334155"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Eyes */}
        {reaction === 'sparkle' || reaction === 'headpat' ? (
          <>
            <path
              d="M36 47 Q41 41 46 47"
              fill="none"
              stroke="#0f172a"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M50 47 Q55 41 60 47"
              fill="none"
              stroke="#0f172a"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </>
        ) : isBlinking ? (
          <>
            <line
              x1="37"
              y1="46"
              x2="45"
              y2="46"
              stroke="#0f172a"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <line
              x1="51"
              y1="46"
              x2="59"
              y2="46"
              stroke="#0f172a"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </>
        ) : reaction === 'surprised' ? (
          <>
            <circle cx="41" cy="46" r="4.2" fill="#0f172a" />
            <circle cx="55" cy="46" r="4.2" fill="#0f172a" />
            <circle cx="39.8" cy="44.5" r="1.5" fill="#ffffff" />
            <circle cx="53.8" cy="44.5" r="1.5" fill="#ffffff" />
          </>
        ) : (
          <>
            <circle cx="41" cy="46" r="3.2" fill="#0f172a" />
            <circle cx="55" cy="46" r="3.2" fill="#0f172a" />
            <circle cx="40" cy="44.8" r="1.2" fill="#ffffff" />
            <circle cx="54" cy="44.8" r="1.2" fill="#ffffff" />
          </>
        )}

        {/* Blush */}
        {showBlush && (
          <>
            <ellipse cx="34" cy="52" rx="4.2" ry="2.2" fill="#fb7185" opacity="0.65" />
            <ellipse cx="62" cy="52" rx="4.2" ry="2.2" fill="#fb7185" opacity="0.65" />
          </>
        )}

        {/* Sweat drop */}
        {showSweatDrop && (
          <path
            d="M71 36 C71 36, 75 42, 75 45 C75 47.3, 73.2 49, 71 49 C68.8 49, 67 47.3, 67 45 C67 42, 71 36, 71 36 Z"
            fill="#38bdf8"
          />
        )}

        {/* Eyebrows */}
        {mood === 'impatient' ? (
          <>
            <line
              x1="36"
              y1="40"
              x2="45"
              y2="42"
              stroke="#1e1b4b"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <line
              x1="60"
              y1="40"
              x2="51"
              y2="42"
              stroke="#1e1b4b"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <path
              d="M37 40 Q41 38 45 40"
              fill="none"
              stroke="#1e1b4b"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M51 40 Q55 38 59 40"
              fill="none"
              stroke="#1e1b4b"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Mouth */}
        {isSpeaking ? (
          <ellipse cx="48" cy="55" rx="4.8" ry="4" fill="#e11d48" />
        ) : reaction === 'surprised' ? (
          <circle cx="48" cy="55.5" r="3.2" fill="#e11d48" />
        ) : reaction === 'shy' ? (
          <path
            d="M44 55 Q48 53 52 55"
            fill="none"
            stroke="#9f1239"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        ) : mood === 'relieved' ||
          reaction === 'headpat' ||
          reaction === 'sparkle' ? (
          <path
            d="M42.5 53.5 Q48 59.5 53.5 53.5 Z"
            fill="#e11d48"
          />
        ) : mood === 'impatient' ? (
          <path
            d="M43 56 Q48 53 53 56"
            fill="none"
            stroke="#7f1d1d"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        ) : (
          <path
            d="M43.5 54 Q48 57.5 52.5 54"
            fill="none"
            stroke="#7f1d1d"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        )}
      </svg>

      {comboCount >= 2 && (
        <span className="absolute bottom-1 left-1 rounded-full bg-fuchsia-600 text-white text-[9px] font-extrabold px-1.5 py-0.5 shadow">
          x{comboCount}
        </span>
      )}

      <span
        className={`absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-white ${
          isSpeaking
            ? 'bg-violet-500 animate-ping'
            : callConnected
            ? 'bg-emerald-500'
            : 'bg-slate-400'
        }`}
      />
    </button>
  );
}

export function WatsonsVoiceCharacterSim({
  scenario,
  attempt,
  onUpdateAttempt,
  onAppendDraftReply,
}: WatsonsVoiceCharacterSimProps) {
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [outfit, setOutfit] = useState<OutfitMode>('watsons');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [spokenInput, setSpokenInput] = useState('');
  const [interimText, setInterimText] = useState('');
  const [micStatus, setMicStatus] = useState<string | null>(null);
  const [callConnected, setCallConnected] = useState(false);
  const [mood, setMood] = useState<'calm' | 'impatient' | 'relieved'>('calm');
  const [resolutionStage, setResolutionStage] =
    useState<ResolutionStage>('verification');
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [reaction, setReaction] = useState<AnimeReaction | null>(null);
  const [reactionBubble, setReactionBubble] = useState<string | null>(null);
  const [reactionCount, setReactionCount] = useState(0);
  const [comboCount, setComboCount] = useState(0);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const manualStopRef = useRef(false);
  const finalTranscriptRef = useRef('');
  const reactionTimerRef = useRef<number | undefined>(undefined);
  const comboTimerRef = useRef<number | undefined>(undefined);

  const speechSupported =
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined';
  const micSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);
  const isSecureOrigin =
    typeof window === 'undefined'
      ? true
      : window.isSecureContext ||
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1';

  const speakLine = (text: string) => {
    if (!voiceEnabled || !speechSupported) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = mood === 'impatient' ? 1.08 : 1.03;
      utterance.pitch = mood === 'impatient' ? 1.08 : 1.18;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsSpeaking(false);
    }
  };

  const handleAvatarClick = () => {
    const nextCombo = comboCount + 1;
    const nextIdx = reactionCount % ANIME_REACTIONS.length;
    const chosen = ANIME_REACTIONS[nextIdx];

    setComboCount(nextCombo);
    setReactionCount((c) => c + 1);
    setReaction(nextCombo >= 5 ? 'surprised' : chosen.type);

    const bubbleText =
      nextCombo >= 5
        ? `x${nextCombo} ANIME FEVER! Full energy~ ⚡`
        : nextCombo >= 3
        ? `x${nextCombo} Combo! ${chosen.bubble}`
        : chosen.bubble;

    setReactionBubble(bubbleText);

    if (voiceEnabled && speechSupported && !isListening) {
      speakLine(nextCombo >= 5 ? 'Combo fever!' : chosen.spoken);
    }

    window.clearTimeout(reactionTimerRef.current);
    reactionTimerRef.current = window.setTimeout(() => {
      setReaction(null);
      setReactionBubble(null);
    }, 2200);

    window.clearTimeout(comboTimerRef.current);
    comboTimerRef.current = window.setTimeout(() => {
      setComboCount(0);
    }, 1800);
  };

  const stopMic = (clearStatus = false) => {
    manualStopRef.current = true;
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore already-stopped instance
    }
    recognitionRef.current = null;
    setIsListening(false);
    setInterimText('');
    if (clearStatus) setMicStatus(null);
  };

  useEffect(() => {
    stopMic(true);
    window.speechSynthesis?.cancel();
    window.clearTimeout(reactionTimerRef.current);
    window.clearTimeout(comboTimerRef.current);
    setIsSpeaking(false);
    setCallConnected(false);
    setMood('calm');
    setResolutionStage('verification');
    setReaction(null);
    setReactionBubble(null);
    setComboCount(0);
    setSpokenInput('');
    finalTranscriptRef.current = '';
    setTranscript([
      {
        id: `init-${scenario.id}`,
        speaker: 'System',
        text: `Ready to dial ${scenario.callerOrCustomer.name} (${scenario.callerOrCustomer.orderId} • ${scenario.callerOrCustomer.mod}).`,
      },
    ]);
  }, [
    scenario.id,
    scenario.callerOrCustomer.name,
    scenario.callerOrCustomer.orderId,
    scenario.callerOrCustomer.mod,
  ]);

  useEffect(() => {
    return () => {
      manualStopRef.current = true;
      window.clearTimeout(reactionTimerRef.current);
      window.clearTimeout(comboTimerRef.current);
      try {
        recognitionRef.current?.abort?.() ?? recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup failure
      }
      window.speechSynthesis?.cancel();
    };
  }, []);

  const startCall = () => {
    const opening =
      scenario.customerTurns[0] ??
      `Hi, I'm calling about my Watsons order ${scenario.callerOrCustomer.orderId}.`;
    setCallConnected(true);
    setMood('calm');
    setResolutionStage('verification');
    setReaction('sparkle');
    setReactionBubble('Moshi moshi! Connected~ ✨');
    setMicStatus(null);
    setTranscript([
      {
        id: `open-${Date.now()}`,
        speaker: 'Customer',
        text: opening,
        mood: 'calm',
      },
    ]);
    speakLine(opening);
    window.clearTimeout(reactionTimerRef.current);
    reactionTimerRef.current = window.setTimeout(() => {
      setReaction(null);
      setReactionBubble(null);
    }, 2200);
  };

  const endCall = () => {
    stopMic(true);
    window.speechSynthesis?.cancel();
    setIsSpeaking(false);
    setCallConnected(false);
  };

  const toggleMic = () => {
    if (isListening) {
      stopMic(false);
      return;
    }

    if (!isSecureOrigin) {
      setMicStatus(
        'Microphone requires HTTPS or localhost. Type your turn or open on localhost.'
      );
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setMicStatus(
        'Speech recognition is unavailable in this browser. Use Chrome/Edge or type below.'
      );
      return;
    }

    window.speechSynthesis?.cancel();
    setIsSpeaking(false);

    const rec = new Ctor();
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 1;

    finalTranscriptRef.current = spokenInput.trim();
    manualStopRef.current = false;

    rec.onresult = (event) => {
      let interim = '';
      let finals = '';

      for (let i = 0; i < event.results.length; i += 1) {
        const res = event.results[i];
        const piece = res?.[0]?.transcript ?? '';
        if (res.isFinal) {
          finals += `${piece} `;
        } else if (i >= event.resultIndex) {
          interim += `${piece} `;
        }
      }

      const combinedFinal = [spokenInput.trim(), finals.trim()]
        .filter(Boolean)
        .join(' ')
        .trim();

      if (finals.trim()) {
        finalTranscriptRef.current = combinedFinal;
        setSpokenInput(combinedFinal);
      }
      setInterimText(interim.trim());
      setMicStatus(null);
    };

    rec.onerror = (event) => {
      const code = event?.error;
      setMicStatus(formatSpeechError(code));
      if (code === 'not-allowed' || code === 'audio-capture' || code === 'network') {
        manualStopRef.current = true;
        setIsListening(false);
        setInterimText('');
      }
    };

    rec.onend = () => {
      setInterimText('');
      if (!manualStopRef.current && recognitionRef.current === rec) {
        try {
          rec.start();
          return;
        } catch {
          // Fall through to stopped state
        }
      }
      recognitionRef.current = null;
      setIsListening(false);
    };

    recognitionRef.current = rec;
    setMicStatus('Listening… speak naturally, then click Stop Mic or Send Turn.');

    try {
      rec.start();
      setIsListening(true);
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setMicStatus(
        'Could not start microphone. Check OS/browser permissions and try again.'
      );
    }
  };

  const buildTailoredCustomerReply = (
    agentUtterance: string,
    nextAttempt: LiveAttemptState,
    flags: {
      detectedTeleconsult: boolean;
      detectedPreClose: boolean;
      detectedHoldSpiel: boolean;
    }
  ): {
    reply: string;
    nextMood: 'calm' | 'impatient' | 'relieved';
    nextStage: ResolutionStage;
  } => {
    const lower = agentUtterance.toLowerCase();
    const { name, orderId, mod } = scenario.callerOrCustomer;
    const holdBreachedWithoutSpiel =
      nextAttempt.holdElapsedSec > scenario.holdLimitSeconds &&
      !nextAttempt.secondHoldSpielSent;

    const asksName = /\b(full name|your name|verify|confirm your name)\b/i.test(lower);
    const asksOrder = /\b(order|wtc-|reference|tracking|pickup|delivery)\b/i.test(lower);
    const mentionsHold = /\b(hold|moment|minute|checking|check)\b/i.test(lower);
    const mentionsStatus =
      /\b(ready|delayed|in transit|confirmed|processed|status|branch|store)\b/i.test(
        lower
      );
    const mentionsRefund = /\b(refund|billing|charge|reversal)\b/i.test(lower);
    const saysGoodbye =
      /\b(bye|goodbye|have a good|take care|thank you for calling)\b/i.test(lower);

    if (holdBreachedWithoutSpiel) {
      return {
        reply: `I've been on hold for over two minutes without an update. Are you still checking ${orderId}?`,
        nextMood: 'impatient',
        nextStage: resolutionStage,
      };
    }

    if (resolutionStage === 'resolved' || (saysGoodbye && nextAttempt.teleconsultIncluded)) {
      return {
        reply: `Thank you again for resolving ${orderId} and sharing the free teleconsultation option. Goodbye!`,
        nextMood: 'relieved',
        nextStage: 'resolved',
      };
    }

    if (flags.detectedPreClose) {
      if (scenario.requiresTeleconsult && !nextAttempt.teleconsultIncluded) {
        return {
          reply: `Before we hang up, do you have a free teleconsultation option for my wellness question on ${mod}?`,
          nextMood: 'calm',
          nextStage: 'teleconsult_check',
        };
      }
      return {
        reply: `No, that covers everything for ${orderId}. Thank you for your help today!`,
        nextMood: 'relieved',
        nextStage: 'closing',
      };
    }

    if (flags.detectedTeleconsult) {
      return {
        reply: `That's really helpful—I'll keep Watsons' free teleconsultation in mind for my follow-up question. Anything else I need to know about ${orderId}?`,
        nextMood: 'relieved',
        nextStage: 'closing',
      };
    }

    if (mentionsStatus || mentionsRefund) {
      const statusLine = mentionsRefund
        ? `Got it, thanks for explaining the refund timeline for ${orderId}.`
        : `Okay, I see—thank you for checking the ${mod} status for ${orderId}.`;
      if (scenario.requiresTeleconsult && !nextAttempt.teleconsultIncluded) {
        return {
          reply: `${statusLine} Also, do you offer a free teleconsultation if I have a pharmacist question?`,
          nextMood: 'calm',
          nextStage: 'teleconsult_check',
        };
      }
      return {
        reply: `${statusLine} Should I expect any further update before pickup?`,
        nextMood: 'relieved',
        nextStage: 'closing',
      };
    }

    if (asksName && !asksOrder) {
      return {
        reply: `Sure, my full name is ${name}. What else do you need to pull up ${orderId}?`,
        nextMood: 'calm',
        nextStage: 'checking_order',
      };
    }

    if (asksOrder && !asksName) {
      return {
        reply: `It's ${orderId} under ${mod}. Can you check if it's delayed or ready?`,
        nextMood: 'calm',
        nextStage: 'checking_order',
      };
    }

    if (flags.detectedHoldSpiel || mentionsHold) {
      return {
        reply: `Appreciate the update—I'll stay on the line while you check ${orderId}.`,
        nextMood: 'calm',
        nextStage: 'checking_order',
      };
    }

    if (resolutionStage === 'verification') {
      return {
        reply: `Hi! Yes, I'm ${name} calling about ${orderId} (${mod}). Can you verify my details and check the status?`,
        nextMood: 'calm',
        nextStage: 'checking_order',
      };
    }

    return {
      reply: `Understood. Just to confirm, are you able to finalize ${orderId} and share any next steps?`,
      nextMood: 'relieved',
      nextStage: 'closing',
    };
  };

  const handleSendAgentTurn = () => {
    const mergedText = [spokenInput.trim(), interimText.trim()]
      .filter(Boolean)
      .join(' ')
      .trim();
    if (!mergedText) return;

    stopMic(true);

    const detectedTeleconsult = /teleconsult|pharmacist|consultation/i.test(
      mergedText
    );
    const detectedPreClose = /anything else|help you with today/i.test(mergedText);
    const detectedHoldSpiel = /another minute|still checking/i.test(mergedText);

    const nextTurns = attempt.turnsCompleted + 1;
    const nextAttempt: LiveAttemptState = {
      ...attempt,
      turnsCompleted: nextTurns,
      teleconsultIncluded: attempt.teleconsultIncluded || detectedTeleconsult,
      preClosingSent: attempt.preClosingSent || detectedPreClose,
      secondHoldSpielSent: attempt.secondHoldSpielSent || detectedHoldSpiel,
    };

    onUpdateAttempt({
      turnsCompleted: nextAttempt.turnsCompleted,
      teleconsultIncluded: nextAttempt.teleconsultIncluded,
      preClosingSent: nextAttempt.preClosingSent,
      secondHoldSpielSent: nextAttempt.secondHoldSpielSent,
    });
    onAppendDraftReply(mergedText, {
      teleconsultIncluded: nextAttempt.teleconsultIncluded,
      preClosingSent: nextAttempt.preClosingSent,
      secondHoldSpielSent: nextAttempt.secondHoldSpielSent,
    });

    const { reply: customerReply, nextMood, nextStage } = buildTailoredCustomerReply(
      mergedText,
      nextAttempt,
      { detectedTeleconsult, detectedPreClose, detectedHoldSpiel }
    );

    setMood(nextMood);
    setResolutionStage(nextStage);
    setTranscript((prev) => [
      ...prev,
      { id: `a-${Date.now()}`, speaker: 'Agent', text: mergedText },
      {
        id: `c-${Date.now() + 1}`,
        speaker: 'Customer',
        text: customerReply,
        mood: nextMood,
      },
    ]);
    setSpokenInput('');
    finalTranscriptRef.current = '';
    speakLine(customerReply);
  };

  const composerValue = [spokenInput, interimText].filter(Boolean).join(' ');
  const canSend = Boolean(composerValue.trim());

  return (
    <div className="glass-card p-4 space-y-3.5 border border-white/85">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="relative">
            {reactionBubble && (
              <div className="absolute -top-9 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap rounded-full bg-[#0e0a24] text-white text-[10px] font-semibold px-2.5 py-1 shadow-md border border-white/30">
                {reactionBubble}
              </div>
            )}
            <CallerCharacterAvatar
              mood={mood}
              isSpeaking={isSpeaking}
              callConnected={callConnected}
              outfit={outfit}
              reaction={reaction}
              reactionCount={reactionCount}
              comboCount={comboCount}
              onAvatarClick={handleAvatarClick}
            />
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-slate-900">
                AI Caller: {scenario.callerOrCustomer.name}
              </span>
              <span className="rounded-full bg-white/80 border border-white px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-700">
                {isListening
                  ? 'Listening'
                  : callConnected
                  ? `${resolutionStage === 'resolved' ? 'Resolved' : 'Live'} • ${mood}`
                  : 'Standby'}
              </span>
              {comboCount >= 2 && (
                <span className="rounded-full bg-fuchsia-500/15 border border-fuchsia-300/70 px-2 py-0.5 text-[10px] font-bold text-fuchsia-900">
                  Combo x{comboCount}
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              Turns: {attempt.turnsCompleted} • Stage: {resolutionStage.replace('_', ' ')} •
              Outfit: {outfit === 'watsons' ? 'Watsons' : 'Casual'} • TTS:{' '}
              {speechSupported
                ? voiceEnabled
                  ? 'On'
                  : 'Muted'
                : 'Unavailable'}{' '}
              • Mic:{' '}
              {!micSupported
                ? 'Text Fallback'
                : !isSecureOrigin
                ? 'Needs HTTPS'
                : isListening
                ? 'Recording'
                : 'Ready'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setOutfit((prev) => (prev === 'watsons' ? 'casual' : 'watsons'))
            }
            className="glass-btn rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 cursor-pointer"
          >
            Outfit: {outfit === 'watsons' ? 'Watsons' : 'Casual'}
          </button>

          {!callConnected ? (
            <button
              type="button"
              onClick={startCall}
              className="rounded-xl bg-[#7e4cf6] hover:bg-[#6b3be0] text-white px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition"
            >
              Start Live Call
            </button>
          ) : (
            <button
              type="button"
              onClick={endCall}
              className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition"
            >
              End Call
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const next = !voiceEnabled;
              setVoiceEnabled(next);
              if (!next) window.speechSynthesis?.cancel();
            }}
            className="glass-btn rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 cursor-pointer"
          >
            {voiceEnabled ? 'Mute Voice' : 'Unmute Voice'}
          </button>
        </div>
      </div>

      {/* Call Transcript */}
      <div className="rounded-2xl bg-white/65 border border-white p-3 max-h-48 overflow-y-auto space-y-2">
        {transcript.map((entry) => (
          <div
            key={entry.id}
            className={`rounded-xl px-3 py-2 text-xs ${
              entry.speaker === 'Customer'
                ? 'bg-purple-500/10 border border-purple-200/70 text-slate-900'
                : entry.speaker === 'Agent'
                ? 'bg-white/90 border border-white text-slate-900 ml-6'
                : 'bg-slate-100/80 text-slate-600 text-[11px]'
            }`}
          >
            <span className="font-bold mr-1.5">{entry.speaker}:</span>
            <span>{entry.text}</span>
          </div>
        ))}
      </div>

      {/* Spoken / Typed Agent Turn Controls */}
      <div className="space-y-2">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={composerValue}
            onChange={(e) => {
              setInterimText('');
              setSpokenInput(e.target.value);
              finalTranscriptRef.current = e.target.value;
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSendAgentTurn();
            }}
            placeholder="Speak with the mic or type what you say to the Watsons caller..."
            className="flex-1 rounded-xl bg-white/85 border border-white px-3 py-2 text-xs text-slate-900 focus:border-[#7e4cf6] focus:outline-none"
          />
          {micSupported && (
            <button
              type="button"
              onClick={toggleMic}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold border cursor-pointer transition ${
                isListening
                  ? 'bg-rose-600 text-white border-rose-300 animate-pulse'
                  : 'glass-btn text-slate-800'
              }`}
            >
              {isListening ? 'Stop Mic' : 'Speak (Mic)'}
            </button>
          )}
          <button
            type="button"
            onClick={handleSendAgentTurn}
            disabled={!canSend}
            className="rounded-xl bg-[#0e0a24] disabled:opacity-45 text-white px-4 py-2 text-xs font-semibold cursor-pointer transition"
          >
            Send Turn
          </button>
        </div>

        {micStatus && (
          <div className="rounded-xl bg-amber-50/90 border border-amber-200 px-3 py-1.5 text-[11px] text-amber-950">
            {micStatus}
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSpokenInput(WATSONS_HOLD_SPIEL_SNIPPET)}
            className="rounded-lg bg-white/75 border border-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-white cursor-pointer"
          >
            Load Hold Spiel
          </button>
          <button
            type="button"
            onClick={() => setSpokenInput(WATSONS_PRE_CLOSE_SNIPPET)}
            className="rounded-lg bg-white/75 border border-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-white cursor-pointer"
          >
            Load Pre-Close
          </button>
          <button
            type="button"
            onClick={() => setSpokenInput(WATSONS_TELECONSULT_SNIPPET)}
            className="rounded-lg bg-white/75 border border-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-white cursor-pointer"
          >
            Load Teleconsult Offer
          </button>
        </div>
      </div>
    </div>
  );
}