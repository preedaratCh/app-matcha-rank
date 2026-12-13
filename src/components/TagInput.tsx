'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { MAX_TAGS } from '@/lib/constants';
import { fetchTags } from '@/lib/data';
import { MAX_TAG_LENGTH, cleanTag, suggestTags, tagKey } from '@/lib/tags';
import { useT } from './i18n';

/** Adds what was typed, in the spelling already used on the site when there is one. */
export function withTag(tags: string[], typed: string, known: string[] = []) {
  const tag = cleanTag(typed);
  if (!tag || tags.length >= MAX_TAGS || tags.some((t) => tagKey(t) === tagKey(tag))) return tags;
  return [...tags, known.find((t) => tagKey(t) === tagKey(tag)) ?? tag];
}

/** Type a tag of your own, or pick one people already use. `draft` is the text not added yet. */
export function TagInput({ tags, onTags, draft, onDraft }: { tags: string[]; onTags: (t: string[]) => void; draft: string; onDraft: (s: string) => void }) {
  const { t: tr } = useT();
  const [used, setUsed] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    fetchTags().then(setUsed).catch(() => {});
  }, []);

  const known = useMemo(() => {
    const seen = new Set(used.map(tagKey));
    return [...used, ...tr.tagIdeas.filter((t) => !seen.has(tagKey(t)))];
  }, [used, tr]);
  const left = known.filter((t) => !tags.some((x) => tagKey(x) === tagKey(t)));
  const typed = cleanTag(draft);
  const shown = suggestTags(typed, left, typed ? 8 : 10);
  const isNew = typed !== '' && ![...known, ...tags].some((t) => tagKey(t) === tagKey(typed));
  const full = tags.length >= MAX_TAGS;

  function add(t: string) {
    onTags(withTag(tags, t, known));
    onDraft('');
  }

  return (
    <div className="lb">
      <label htmlFor="tag-input">
        <span>
          {tr.form.tags}{' '}
          <span className="sub">
            {tags.length}/{MAX_TAGS}
          </span>
        </span>
      </label>
      <div className="tagbox" onClick={() => input.current?.focus()}>
        {tags.map((t) => (
          <button key={t} type="button" className="tagon" onClick={() => onTags(tags.filter((x) => x !== t))} aria-label={tr.form.tagRemove(t)}>
            #{t} <span aria-hidden>×</span>
          </button>
        ))}
        {!full && (
          <input
            ref={input}
            id="tag-input"
            value={draft}
            maxLength={MAX_TAG_LENGTH}
            onChange={(e) => (/[,\n]$/.test(e.target.value) ? add(e.target.value) : onDraft(e.target.value))}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === 'Enter') {
                e.preventDefault();
                if (typed) add(typed);
              } else if (e.key === 'Backspace' && !draft && tags.length) onTags(tags.slice(0, -1));
            }}
            placeholder={tags.length ? tr.form.tagsMore : tr.form.tagsPh}
            enterKeyHint="done"
            autoComplete="off"
            autoCapitalize="none"
          />
        )}
      </div>
      {!full && (shown.length > 0 || isNew) && (
        // Keeps the keyboard open while tapping suggestions.
        <div className="pick" onPointerDown={(e) => document.activeElement === input.current && e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
          {shown.map((t) => (
            <button key={t} type="button" onClick={() => add(t)}>
              #{t}
            </button>
          ))}
          {isNew && (
            <button type="button" className="newtag" onClick={() => add(typed)}>
              {tr.form.tagAdd(typed)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
