# Portfolio analytics

The portfolio uses the [GA4 property Michael selected](https://analytics.google.com/analytics/web/#/a43091937p471193121/reports/intelligenthome), property **471193121**, stream **my-portfolio-web** (10090923606), measurement ID `G-QX3J7BJKWZ`. The site loads the tag once per document. Switching stories in the same dialog records a selection through `panel_open`.

The [custom definitions](https://analytics.google.com/analytics/web/#/a43091937p471193121/admin/customdefinitions/hub) and [key event](https://analytics.google.com/analytics/web/#/a43091937p471193121/admin/events/hub) are configured in GA4. The new website instrumentation starts measuring public traffic when the build is deployed.

## Three reports worth checking

| Question | How to explore it |
| --- | --- |
| Which projects hold attention? | In a free-form exploration, put **Portfolio item** in rows and **Event name** in columns. Compare total users for `panel_open` and `panel_engaged`. Filter by **DNA category** or break down opens by **Interaction method**. |
| Do readers go on to try the product? | Use an open funnel with `case_study_click`, `case_study_read` and `project_visit` in sequence. Filter by **Case study**. Direct arrivals can enter mid-funnel. Use **Reading section** with `section_view` to see which headings people reached. |
| Where do inquiries drop off? | Use a closed funnel from `contact_open` to `contact_start` to `contact_submit`, allowing intervening events. Break down by **Contact intent**. Separately, filter to `contact_validation` and `contact_error` and group by **Contact issue**. |

Use total users for reach and event count for repeated activity. A person can choose several projects. A click on an email address or résumé records interest. Only `contact_submit` is marked as the portfolio inquiry key event. It requires both a successful HTTP response and a positive API acknowledgement. Inbox delivery is a separate step.

## What the site measures

| Event | Trigger |
| --- | --- |
| `panel_open`, `panel_close` | A new story becomes active, or the story dialog closes. A wheel gesture commits only its final selection. The previous item is `none` on entry. Opening a contact form over a story preserves that story. |
| `panel_engaged` | Eight cumulative seconds of visible story time per selection. Hidden tabs and an open contact form pause the clock. |
| `dna_rotate`, `dna_pause`, `dna_play`, `type_picker_open` | Deliberate helix and type picker interaction. Rotation is counted per gesture. |
| `section_jump`, `section_view` | A section link is used, or the section heading is visible for 850 ms, once per page visit per heading. |
| `case_study_click`, `case_study_read`, `portfolio_return` | A case study link is clicked, its final call to action is visible for 850 ms, or a return link is clicked. Reaching the end cannot prove someone read every section. |
| `project_visit`, `social_click` | Outbound product and social links. The destination field records the domain only. |
| `replay_start`, `replay_progress`, `replay_speed` | First playback per video element, 25/50/75/90 percent of unique footage played, and a deliberate rate change. Seeking over footage and playing a segment twice do not add coverage. Compare manual starts separately from hover, preview and in-view playback. |
| `diagram_pause`, `diagram_play` | A reader uses a case study diagram’s motion control. |
| `resume_open`, `open_to_roles_click`, `email_click`, `email_copy` | Résumé click, availability click, email link click or successful clipboard copy. |
| `contact_open`, `contact_start`, `contact_validation`, `contact_error`, `contact_submit` | Form opened, first edit, local validation, server or network problem, and API-confirmed success. |

## Event-scoped custom dimensions

| GA4 name | Parameter | Example |
| --- | --- | --- |
| Portfolio item | `panel` | `work-paddlescreens` |
| DNA category | `category` | `work` |
| Interaction method | `method` | `home_rung`, `type_drag`, `next`, `swipe` |
| Link placement | `placement` | `story`, `header`, `footer` |
| Case study | `case_study` | `paddlescreens`, `beleeg` |
| Reading section | `section_name` | `copilot` |
| Previous portfolio item | `previous_panel` | `work-beleeg` |
| Contact intent | `context` | `role`, `general` |
| Contact issue | `reason` | `email`, `too_early`, `network` |
| Replay milestone | `video_percent` | `75` |
| Replay speed | `playback_rate` | `0.5` |

Dimensions apply to the events that carry them. To measure how people select stories, filter **Interaction method** to `panel_open`. For playback, use the same dimension with `replay_start`. The [Google Analytics event guide](https://developers.google.com/analytics/devguides/collection/ga4/events) and [custom dimensions guide](https://support.google.com/analytics/answer/14239696?hl=en) explain how the tag and reporting settings fit together.

## Testing and privacy

- Local and staging builds are silent by default. Production hosts are `michaelmontalbano.com` and `www.michaelmontalbano.com`.
- Use [local event preview](http://127.0.0.1:5300/?analytics=preview#work-paddlescreens) to inspect `window.dataLayer` in the console without loading Google. Set the query on each document you test. Preview mode affects analytics only. The contact form still uses its real endpoint.
- `?analytics=debug` loads the real tag and can send events to GA4. Use it only for deliberate DebugView checks. The automated tests use preview mode and intercept contact requests. Run `npm run test:e2e -- tests/analytics.spec.ts` to repeat them.
- The analytics implementation excludes form contents, clipboard text, arbitrary query parameters, URL fragments and raw error messages. It keeps the referrer origin and short campaign values for `utm_source`, `utm_medium`, `utm_campaign`, `utm_id`, `utm_term` and `utm_content`. Keep personal information out of campaign tags.
- After deployment, check one page view per document, then one `panel_open` per settled selection. Compare replay progress with actual playback. Avoid submitting a real inquiry for a tracking check.
