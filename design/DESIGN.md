# How RSemble looks and moves

Updated 25 December 2026. This document is the reference for colour, type, layout and motion. `mockup.html` remains the reference for what each screen holds and for its wording.

## The idea: a blind audition

RSemble asks several models the same question and has a judge score the answers without knowing who wrote them. The interface is built around that one fact.

- While models answer, each has its own lane with its name in full view.
- While the judge reads, the names are struck out, because the judge cannot see them either.
- When the scores arrive, the standings first appear the way the judge saw them: letters, no names, no scores. Then the names return, the rows move into score order, and the scores count up.

That opening plays once, when a run finishes in front of you. A run opened from History shows its final standings at once.

## Colour

A dark stage, warm white type, and one colour that points at things.

| Role | Dark | Light |
|---|---|---|
| Background | `#0a0a0b` | `#f3f0e8` |
| Panel | `#111113` | `#faf8f2` |
| Line | `#27272b` | `#dbd7cb` |
| Text | `#f4f1ea` | `#131311` |
| Quiet text | `#9d9b94` | `#615f58` |
| Limelight, as a fill | `#d2ff3a` | `#c9f52b` |
| Limelight, as text | `#d2ff3a` | `#3b5700` |
| Warning | `#ffb35c` | `#9a4a00` |

Limelight marks the main action on a screen, the winner, and whatever is live. Nothing else is coloured.

## Type

Three families, all served from the app itself, so no other website is contacted.

| Family | Used for |
|---|---|
| Instrument Serif | Headlines, the question, model names where they are the subject, the winning score |
| Geist | Everything that is read or pressed |
| Geist Mono | Small labels in capitals, scores, counts and times |

Headlines are large and tight. The question on the Ask screen runs up to 116 px; the word that matters is set in italic limelight.

## Layout

- The page is 1120 px wide at most. A 200 px rail on the left holds section labels; the content sits beside it. Headlines, the question box, the lanes and the standings span both.
- Lists are rows divided by hairlines and numbered like a contents page. Panels are kept for things that are read at length or edited.
- Below 760 px the rail folds away and everything stacks.

## Motion

| What | How | Why |
|---|---|---|
| A page arriving | Fades up 10 px in 0.36 s, parts 30 ms apart | So a change of page reads as one movement |
| Pressing a button | Shrinks to 97% for 0.16 s | The press is felt |
| Names struck out | Colour to a solid bar in 0.5 s | Shows what the judge cannot see |
| Standings opening | Held 1.1 s, rows slide 0.9 s, scores count 0.9 s | The one moment worth watching |
| Light following the pointer | Trails the pointer, closing a tenth of the gap each frame | Decoration only |

Rules:

- Movement uses `transform` and `opacity` only, with a strong ease-out (`cubic-bezier(0.23, 1, 0.32, 1)`).
- Nothing that is used many times a day waits for an animation. Typing, switching and choosing are instant.
- Hover effects apply only where there is a real pointer.
- With reduced motion switched on in the system, nothing moves and the standings appear already sorted.

## Texture

A soft glow falls from the top of the page, and a fine film grain lies over everything so large dark areas do not look flat. Both are drawn in CSS.
