"use client";

import { useMemo, useState } from "react";
import { Copy, Hash, Plus, X } from "lucide-react";
import { useUpdateContentCarousel } from "@/lib/hooks/crm/use-content-carousel";
import { useContentIdentityElement } from "@/lib/hooks/crm/use-crm";
import type { ContentCarousel } from "@/lib/services/crm/content-carousel.service";
import type { ContentIdentityRow } from "@/lib/services/crm/content-identity.service";
import {
  bannedHashtags,
  captionLimitsFor,
  composeCaption,
  suggestHashtags,
  toHashtag,
  type VocabularyContent,
} from "@/lib/content-studio/caption";
import { notify } from "@/utils/shared/toast.utils";

// Operator Growth Program — the offering the content identity is
// scoped to. The vocabulary element supplies the suggested and banned tags.
const IDENTITY_OFFERING_ID = 1;
const MAX_SUGGESTIONS = 8;

export function CaptionEditor({ carousel }: { carousel: ContentCarousel }) {
  const update = useUpdateContentCarousel(carousel.id);
  const { data: identity } = useContentIdentityElement(IDENTITY_OFFERING_ID, "vocabulary");
  const vocabulary = ((identity as ContentIdentityRow | null | undefined)?.content ??
    null) as VocabularyContent | null;

  const savedCaption = carousel.caption ?? "";
  const savedTags = useMemo(() => carousel.hashtags ?? [], [carousel.hashtags]);

  const [caption, setCaption] = useState(savedCaption);
  const [tags, setTags] = useState<string[]>(savedTags);
  const [tagInput, setTagInput] = useState("");
  const [tagError, setTagError] = useState<string | null>(null);

  const limits = captionLimitsFor(carousel.platform);
  const composed = composeCaption(caption, tags);
  const overCaption = composed.length > limits.captionMax;
  const overTags = tags.length > limits.hashtagMax;
  const dirty = caption !== savedCaption || tags.join(" ") !== savedTags.join(" ");

  const banned = useMemo(() => new Set(bannedHashtags(vocabulary)), [vocabulary]);
  const suggestions = useMemo(
    () => suggestHashtags(carousel, vocabulary, tags).slice(0, MAX_SUGGESTIONS),
    [carousel, vocabulary, tags]
  );

  const addTag = (raw: string) => {
    const tag = toHashtag(raw);
    if (!tag) {
      setTagError("Hashtags use letters and numbers only.");
      return;
    }
    if (tags.includes(tag)) {
      setTagError(`#${tag} is already on this carousel.`);
      return;
    }
    if (banned.has(tag)) {
      setTagError(`#${tag} is a banned term in the content identity.`);
      return;
    }
    setTags((t) => [...t, tag]);
    setTagInput("");
    setTagError(null);
  };

  const removeTag = (tag: string) => setTags((t) => t.filter((x) => x !== tag));

  const onTagKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === "," || e.key === " ") {
      e.preventDefault();
      if (tagInput.trim()) addTag(tagInput);
      return;
    }
    if (e.key === "Backspace" && !tagInput && tags.length) {
      e.preventDefault();
      removeTag(tags[tags.length - 1]);
    }
  };

  const save = () => update.mutate({ caption: caption.trim() || null, hashtags: tags });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(composed);
      notify.success("Caption copied");
    } catch {
      notify.error("Could not copy the caption");
    }
  };

  return (
    <div className="border border-base-300 rounded-lg p-4 bg-base-100 space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Hash size={16} className="text-primary" /> Caption
        </h3>
        {update.isPending && <span className="text-xs text-neutral">saving…</span>}
        <span className={`text-xs ml-auto ${overCaption ? "text-error" : "text-neutral"}`}>
          {composed.length.toLocaleString()} / {limits.captionMax.toLocaleString()} ·{" "}
          {limits.label}
        </span>
      </div>

      <textarea
        value={caption}
        rows={6}
        placeholder="Write the post copy. Hashtags are added below and count toward the same limit."
        aria-label="Caption"
        onChange={(e) => setCaption(e.target.value)}
        className="textarea textarea-bordered w-full text-sm leading-relaxed"
      />

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-xs uppercase tracking-wide text-neutral">Hashtags</span>
          <span className={`text-xs ${overTags ? "text-error" : "text-neutral"}`}>
            {tags.length} / {limits.hashtagMax}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {tags.map((t) => (
            <span
              key={t}
              className={`badge badge-sm gap-1 ${banned.has(t) ? "badge-warning" : "badge-ghost"}`}
              title={banned.has(t) ? "Banned term in the content identity" : undefined}
            >
              #{t}
              <button type="button" aria-label={`Remove #${t}`} onClick={() => removeTag(t)}>
                <X size={11} />
              </button>
            </span>
          ))}
          <input
            type="text"
            value={tagInput}
            placeholder="Add hashtag"
            aria-label="Add hashtag"
            onChange={(e) => {
              setTagInput(e.target.value);
              setTagError(null);
            }}
            onKeyDown={onTagKey}
            onBlur={() => {
              if (tagInput.trim()) addTag(tagInput);
            }}
            className="input input-xs input-bordered w-36"
          />
        </div>

        {tagError && <p className="text-xs text-error">{tagError}</p>}

        {suggestions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs uppercase tracking-wide text-neutral">Suggested</span>
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                className="btn btn-xs btn-ghost gap-1"
                onClick={() => addTag(s)}
              >
                <Plus size={11} />#{s}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        <span className="text-xs text-neutral">{dirty ? "Unsaved changes" : "Saved"}</span>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            className="btn btn-xs btn-outline gap-1.5"
            disabled={!composed}
            onClick={copy}
          >
            <Copy size={13} />
            Copy
          </button>
          <button
            type="button"
            className="btn btn-xs btn-primary"
            disabled={!dirty || update.isPending}
            onClick={save}
          >
            {update.isPending ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
