import { useEffect, useRef, useState } from "react";
import { useSettings } from "../../app/settings";
import "./nativeKeys.css";

/** Whether she chose the phone's own keyboard for the word games. */
export const useDeviceKeyboard = () => useSettings().keyboard === "device";

/*
 * The phone's keyboard, for games that draw their own. A hidden text field takes the typing
 * and turns each letter, delete and enter into the same keydown the game already listens for
 * on the window (the way a computer keyboard works), so a game needs no code of its own.
 *
 * The field always holds one space, so delete has something to remove on every keyboard;
 * whatever is typed is read off, sent on, and the space put back.
 */

const SENTINEL = " ";

const send = (key: string) =>
  window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));

/** What the field gained or lost since the space was put back: keys to send, in order. */
export function keysFrom(value: string): string[] {
  if (value.length < SENTINEL.length) return ["Backspace"];
  const added = value.startsWith(SENTINEL)
    ? value.slice(SENTINEL.length)
    : value.replace(SENTINEL, "");
  return [...added].map((ch) => (ch === "\n" ? "Enter" : ch));
}

interface Props {
  /** A button for enter beside the keyboard toggle (the phone's own return key works too). */
  readonly enterLabel?: string;
  readonly enterDisabled?: boolean;
  /** A code of digits: the phone's number pad. */
  readonly digits?: boolean;
}

export function NativeKeys({ enterLabel, enterDisabled, digits }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reset = () => {
      el.value = SENTINEL;
      el.setSelectionRange(SENTINEL.length, SENTINEL.length);
    };
    reset();
    const onInput = () => {
      keysFrom(el.value).forEach(send);
      reset();
    };
    // The field's own keydowns stay here: the game hears them once, from send().
    const onKeyDown = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === "Enter") {
        e.preventDefault();
        send("Enter");
      }
    };
    // How much of the screen the keyboard covers, so the board can sit above it.
    const vv = window.visualViewport;
    const cover = () => {
      const kb =
        document.activeElement === el && vv
          ? Math.max(0, window.innerHeight - vv.height)
          : 0;
      document.documentElement.style.setProperty("--kb", `${Math.round(kb)}px`);
      document.documentElement.classList.toggle("kb-open", kb > 80);
    };
    const onFocus = () => {
      setOpen(true);
      reset();
      window.setTimeout(cover, 300);
    };
    const onBlur = () => {
      setOpen(false);
      cover();
    };
    // Tapping the board while typing keeps the keyboard up: the tap may take the focus, so
    // give it back once the tap has done its work.
    let typing = false;
    const onDown = () => (typing = document.activeElement === el);
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (
        !typing ||
        t?.closest(
          'input, textarea, select, [role="dialog"], .sheet, .native-keys__toggle',
        )
      )
        return;
      el.focus({ preventScroll: true });
    };
    el.addEventListener("input", onInput);
    el.addEventListener("keydown", onKeyDown);
    el.addEventListener("focus", onFocus);
    el.addEventListener("blur", onBlur);
    vv?.addEventListener("resize", cover);
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("click", onClick);
    // Open it straight away where the phone allows it (a tap just brought her here).
    el.focus({ preventScroll: true });
    return () => {
      el.removeEventListener("input", onInput);
      el.removeEventListener("keydown", onKeyDown);
      el.removeEventListener("focus", onFocus);
      el.removeEventListener("blur", onBlur);
      vv?.removeEventListener("resize", cover);
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("click", onClick);
      document.documentElement.style.setProperty("--kb", "0px");
      document.documentElement.classList.remove("kb-open");
    };
  }, []);

  const toggle = () => {
    const el = ref.current;
    if (!el) return;
    if (open) el.blur();
    else el.focus({ preventScroll: true });
  };

  return (
    <div className="native-keys">
      <input
        ref={ref}
        className="native-keys__input"
        type="text"
        inputMode={digits ? "numeric" : "text"}
        lang={digits ? undefined : "he"}
        dir="rtl"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint={enterLabel ? "go" : "done"}
        aria-label={digits ? "הקלדת מספרים" : "הקלדה"}
        tabIndex={-1}
      />
      <button
        className="native-keys__toggle"
        onPointerDown={(e) => e.preventDefault()}
        onClick={toggle}
        aria-pressed={open}
      >
        <span aria-hidden="true">⌨️</span>
        {open ? "להסתיר את המקלדת" : "לגעת כאן כדי להקליד"}
      </button>
      {enterLabel && (
        <button
          className="native-keys__enter"
          onClick={() => send("Enter")}
          disabled={enterDisabled}
        >
          {enterLabel}
        </button>
      )}
    </div>
  );
}
