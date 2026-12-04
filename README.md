# myhealth — complete website

Ten pages, the original doctor and AI characters, real application screenshots, an interactive introduction, and a video area. Built around the supplied proposal and report with the latest inspected repository scope.

## Open it now — no installation

1. Extract the ZIP.
2. Double-click **START-HERE.html**.
3. Use the menu to move between all ten pages.

The standalone file contains the styles, scripts, images, pages, and source-text downloads. No package installation, server, or Internet connection is needed to explore it. Internet is needed only for external links, including the Flutter app demo. A browser with JavaScript is required for the standalone file. You may also open `dist/index.html`; the multipage website includes its main content directly in each HTML file.

## Pages

| File | Purpose |
| --- | --- |
| index.html | Product introduction, real patient screenshots, AI chat, role selector, journey, video |
| about.html | Problem, mission, vision, objectives, all three team members, supervisor |
| services.html | Patient, staff, admin, and all five staff roles |
| features.html | 25 searchable capabilities with audience filters and honest status labels |
| demo.html | Three interactive workflows, full-app link, video area, FAQ |
| contact.html | Confirmed email, draft-email form, LinkedIn placeholder |
| project-details.html | Report coverage, scope, technology, research, evidence, timeline, roadmap, source text |

## Walkthrough video

Home and Demo show the MyHealth demo from YouTube in **Meet myhealth**. It is embedded from `youtube-nocookie.com` and plays only when the visitor presses Play. A **Watch on YouTube** link below the player opens the same video if embedded playback is blocked. Change the video with `youtubeVideoId` in `src/config.cjs`; an MP4 set in `walkthroughVideo` takes priority.

### Use your own MP4 instead

To try a video immediately, open Home or Demo, expand **Preview your own video**, and choose a video from your device. This only plays the file locally; it does not upload, save, or publish it. Reloading or leaving the page clears the preview.

For the published website:

1. Put the finished MP4 at `dist/assets/walkthrough.mp4`.
2. Edit `src/config.cjs`: set `walkthroughVideo: 'assets/walkthrough.mp4'`.
3. Optionally add a WebVTT captions file and set `walkthroughCaptions`.
4. Run `node build.cjs`.
5. Upload the contents of `dist/` to your static host.

This updates the Home and Demo video players. Use an H.264 MP4 for broad browser compatibility. The standalone file does not embed large videos; after configuring a relative video path, keep its referenced `assets` directory alongside the standalone file or use the normal `dist` website. An HTTPS video URL also works when online.

## Edit and rebuild

Node.js 18 or newer is needed only to regenerate files. There are no package dependencies and no `npm install` step.

```text
node build.cjs
node check.cjs
```

- `src/config.cjs`: contact, links, walkthrough, review information.
- `src/content.cjs`: main page content.
- `src/details.cjs`: report and proposal detail page.
- `src/components.cjs`: shared navigation, footer, video area, and components.
- `src/client.js`: role switching, search, guided demo, draft-email form, local video preview.
- `dist/style.css`: responsive layout, colors, typography, reduced-motion and print rules.
- `dist/assets/`: actual logo, app screenshots, supplied characters.
- `docs/CONTENT-COVERAGE.md`: proposal/report/requirement-to-page map.
- `docs/SOURCE-REVIEW.md`: source scope, assets, evidence, and verification limits.

`build.cjs` generates the ten HTML pages, browser assets, the standalone preview, and page metadata. Edit source files rather than generated HTML. To serve locally when desired, run `node preview.cjs` and open the URL it prints.

## Patient preview and MyHealth AI Chat

The site is published by GitHub Pages at https://myhealthbh.online on every push to `main` (`.github/workflows/pages.yml`). **See the patient app** shows real Flutter screens with Home, Appointments and Health records tabs. **Try the app** opens the hosted Flutter demo. **Open AI chat** opens MyHealth AI Chat: a roomy panel in the device preview on laptops, and a full-screen chat on phones.

### How the chat works

- **Open AI chat** opens **Care Navigator**, the website version of the app's chat panel: the same header, bubbles, page buttons, attachment card and colours, and the same routing and [MyHealth AI gateway](https://github.com/Meftah7/myhealthcare_v2/tree/main/services/report_ai) endpoints as the app. Restart clears the conversation and the document; Close ends the session.
- **Only documents issued by MyHealth are explained.** The paperclip (or dropping a file on the chat) attaches a PDF, Word (.docx) or text file up to 20 MB. The browser computes its SHA-256 fingerprint and reads the verification code printed on it (`src/patient-documents.js`; pdf.js 4.10.38), then asks the gateway (`/v1/assistant/document/verify`) whether MyHealth issued exactly that file. The gateway accepts it only if its trusted registry has that fingerprint, the code matches the same record, the version is still valid, and it belongs to the demo account's patient or a linked family member. A MyHealth logo, doctor name or code alone is never enough; an external, edited, forged or another patient's document gets *"I'm sorry, but I can only analyze official documents issued by MyHealth…"* with **Open Documents**.
- **Try a MyHealth demo document** lists **fictional** documents issued for the demo account, one or more of each type the app issues (sick leave, lab results — normal, abnormal and urgent — prescription, payment statement, imaging, referral, visit summary and report, fitness, attendance, an Arabic certificate and a child's certificate via family access). They live in `dist/assets/samples/verified/`, are rendered with the app's own issued-document renderer, and are listed with their fingerprints in `src/demo-documents.json`; `check.cjs` fails if a file no longer matches. Update them from the gateway repository with `node tools/verified_documents.mjs --check --copy <this repo>/dist/assets/samples/verified`.
- **Open conversation** (`POST /v1/assistant`, role `patient`): greetings and small talk, how to do things in MyHealth, follow-ups such as "can I cancel it there?". Replies carry the app's page buttons (for example **Find a doctor**, **Open Medications**), which open the matching route in the demo app.
- **The answer**: **Explain** (`/v1/assistant/document/explain`) returns sections chosen for the document type — *What does your document say?*, the key facts as cards, *Am I in danger?* / *Should I be worried?* with a status badge, *What your document points out*, *Will I be okay?*, *What should I do next?* — plus page buttons checked against the app's knowledge base. Green is used only for findings the document records as normal, orange for recorded concerns, red for recorded urgent findings; the level comes from the document, never the AI. A payment statement or attendance certificate gets no health sections. **From your document** shows the document's own lines. Follow-ups (`/v1/assistant/document/followup`) stay with the active document: "Am I okay?", "When does my sick leave end?", "Explain it in Arabic", "in easier words", "Take me to my appointments". Several documents can be open; the bar above the conversation switches between them.
- **What is sent**: the visitor's message and the recent conversation, with names, IDs, phone numbers, emails, dates and similar details removed in the browser first (the gateway removes them again). For a document, only its fingerprint and printed verification code: the file and its text never leave the browser, and the gateway explains its own copy. DeepSeek sees only de-identified facts (no names, IDs, codes, clinic or dates). This website's token is refused by the gateway's endpoints that take document text.
- **Same rules as the app**: emergencies get the emergency message at once; medical questions (symptoms, medicines, "is my result normal?") get the app's fixed refusal with **Message my doctor** and **Book an appointment**; unrelated requests get the app's out-of-scope reply. The gateway applies these rules, so the website and the app answer the same way.
- Labels match the app: **DeepSeek**, **MyHealth wording · not AI** (the gateway's fixed explanation, used when the AI is unavailable or its wording fails a check), **Saved general explanation**, and **On-device guide · not AI** when the gateway cannot be reached. Without the gateway, documents cannot be checked, so they are not explained. Fixed replies, emergencies and refusals carry no label. The chat panel follows the device's light or dark mode, and Arabic answers are laid out right to left.
- The chat needs the published site (https or localhost). `START-HERE.html` links to it instead.

### Configuration

| GitHub Actions variable | Value |
| --- | --- |
| `REPORT_AI_ORIGIN` | `https://myhealth-ai-gateway.onrender.com` (exact origin, no path) |
| `REPORT_AI_CLIENT_TOKEN` | This website's public installation token. It ships in the browser bundle by design and identifies the website build, not a visitor. |
| `REPORT_AI_MODE` | Optional: `offline` builds a chat that only reads on the device. |

On Render, `REPORT_AI_ORIGINS` must include `https://myhealthbh.online`, and the website token must be in both `REPORT_AI_CLIENT_TOKENS` and `REPORT_AI_VERIFIED_ONLY_TOKENS` (so it can only discuss verified MyHealth documents). `DEEPSEEK_API_KEY` stays on Render only. Each deploy runs `node gateway-check.cjs --smoke`: it fails when the token or origin is rejected or the assistant reply has the wrong shape, checks one live MyHealth AI reply, that a demo document is verified and explained and an unknown one refused, and warns when the gateway is unavailable.

Local test against a local gateway: `REPORT_AI_ORIGIN=http://127.0.0.1:8790 REPORT_AI_CLIENT_TOKEN=<token> REPORT_AI_ALLOW_LOOPBACK=1 node build.cjs`, then `PORT=5174 node preview.cjs`. Rebuild with plain `node build.cjs` before committing so no token is stored in Git.

## Contact and publishing

The public contact email is **info@myhealthbh.online**, set once as `email` in `src/config.cjs` and reused by the Contact page, footer, contact form draft, and copy button. The contact form opens an email draft; it is not a server-submitted form. No message is sent automatically. LinkedIn is an icon with “coming soon” text, because no account was supplied. No domain or phone number was invented.

Deploy only `dist/` to a static host. No backend or secret key is required for this marketing website. The live Flutter demo remains a separate application linked from the website. This ZIP is the complete marketing website, not a copy of the Flutter application repository.

## Source and verification notes

All user-facing claims are bounded by the report and current repository review. Future features, simulated payments, incomplete delivery, and disabled clinical AI are labelled. The complete extracted text from both supplied PDFs is included under `dist/downloads/`; the original illustrated PDFs are not reproduced.

Static validation passed for seven pages, 220 local links/assets, 38 image alternatives, JavaScript syntax, embedded standalone assets, and key content coverage. A browser launch was attempted but unavailable, so live browser layout and interaction verification remain unconfirmed. The existing Sites project could not be published because its Git connection failed in this environment. No live marketing-site URL is claimed.

## Team profiles

Home and About show names in the order Mohammed, Ali, Sayed. Hover over the group, or focus it with a keyboard, to reveal all three names. Names remain visible on touchscreens. Each character and profile card opens a separate profile page. Roles type character by character; Ali alternates Backend Developer and Designer. Reduced-motion users see the full roles without animation.

- mohammed.html: Mohammed — Software Engineer
- ali.html: Ali — Backend Developer & Designer
- sayed.html: Sayed — Software Engineer

The group illustration belongs at dist/assets/team.png. The source uses initials if the file is absent, rather than substituting a different person's picture. Add the approved final image at that path and run node build.cjs to include the group and cropped character portraits in every output.
