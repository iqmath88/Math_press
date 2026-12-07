# v0.9.0-alpha.5 High-Speed PDF baseline (pilot)

Isolated branch from a76ac38, with no editor, raster engine, document schema or storage changes. The release PR stays separate. Run the new performance workflow on this branch; each of eight jobs exercises three cold-browser exports of the same deterministic fixture. The hybrid fixture uses a fixed chapter page every fifth sheet, with flow content between; these are synthetic fixtures, not a complete image-heavy real workbook. Exact page count, A4 dimensions, raster DPI, PDF SHA and aggregate image area are checked. Failure is recorded rather than silently omitted. No positional pixel/visual seam proof is implied.

The existing benchmark now measures preview, dialog setup and render as one end-to-end interval and samples memory before preview through PDF readiness. Linux browser-tree RSS includes shared pages; sampled PSS apportions shared pages and is not an iPad or exact unique-memory measurement. Sampling overhead is included and must remain identical for comparisons. Report medians, raw samples and nearest-rank P95; three rounds are a pilot only. Increase repeats and compare baseline/candidate on the same host in alternating order before claiming improvements. Do not compare different hosted runners as a controlled A/B test.

Run locally with a prebuilt preview, e.g. node experiments/benchmarkPdfMatrix.cjs http://127.0.0.1:4174/ hybrid 50 ./benchmark-output 3

Targets at 300 DPI (end-to-end): 10 <4 s, 50 <15 s, 100 <30 s, 200 <75 s; memory reduction target 40% on a comparable measured metric. These are goals, not results. Preserve 600 DPI, visual quality and Preflight. No performance result has yet been measured for this pilot. WebKit and physical iPad require separate runs. No production deployment.

Historical profiles follow.

# Alpha.3 conversion profile

Browser: Chromium on Linux, headless, 1440×1000. Reference: v0.6.1-rc.2. Compared the local alpha.2 build and alpha.3 on the same host. The elapsed benchmark opens the same Arabic fixture with explicit page breaks, alternates candidate order, warms up twice and measures the dollar-delimiter conversion 20 times per size. Time includes keyboard automation and waiting for the resulting math node.

| pages | build | median ms | P95 ms | min–max ms |
| ---: | --- | ---: | ---: | ---: |
| 10 | rc.2 | 21.38 | 37.74 | 10.71–62.50 |
| 10 | alpha.2 | 47.25 | 70.47 | 13.17–71.17 |
| 10 | alpha.3 | 42.09 | 61.78 | 17.09–109.35 |
| 50 | rc.2 | 46.89 | 72.89 | 18.93–77.99 |
| 50 | alpha.2 | 54.29 | 77.29 | 25.97–80.03 |
| 50 | alpha.3 | 50.21 | 79.18 | 27.50–89.26 |
| 100 | rc.2 | 68.28 | 86.68 | 26.55–126.05 |
| 100 | alpha.2 | 54.95 | 94.61 | 33.02–124.98 |
| 100 | alpha.3 | 77.58 | 106.47 | 41.63–126.60 |

## CDP trace on a 50-page fixture

A separate 12-cycle trace brackets each conversion through two animation frames. There are three document transactions per cycle across setup and conversion. Median sums per marked window:

| build | EventDispatch | UpdateLayoutTree | Layout | Paint | page transactions per 12 cycles |
| --- | ---: | ---: | ---: | ---: | ---: |
| rc.2 | 30.45 ms | 2.43 ms | 2.59 ms | 0.84 ms | 24 |
| alpha.2 | 48.93 ms | 7.19 ms | 3.11 ms | 1.74 ms | 24 |
| alpha.3 | 51.28 ms | 7.63 ms | 3.49 ms | 1.65 ms | 3 |

Trace events can nest, so the columns cannot be added to estimate latency. The local probe is `node experiments/profileConversion.cjs URL1 URL2 URL3` with optional `MATHPRESS_QA_OUTPUT` and `MATHPRESS_CHROMIUM`. Trace JSON files can be loaded by Chromium DevTools.

A confirmed source of unnecessary work was a pagination-signature reset for every document transaction. Even when mapping preserved every widget and the break plan had the same dimensions, the next frame issued a pagination transaction, which also notified the toolbar. Alpha.3 checks the measured break plan and the positions of every mapped widget. It skips only an exact match. It still measures and recalculates on real changes. Toolbar-only refresh skips transactions that change neither content, selection nor stored marks.

The largest alpha.2 Layout stack in the three-build trace passed through MathLive's `connectedCallback`; a corresponding stack in alpha.3 reached MathLive's `userSelect` getter. All builds attached exactly one new MathLive field per conversion. Style-tree work remained higher than rc.2 after the pagination fix, so the remaining latency has not been attributed to a single cause. The fixture contains plain paragraphs and manual breaks, with galleries closed and no watermarks, tables, images or box styling. This exercise does not establish React commit, autosave, or layout costs for those features.

The 15% gate is still open. Alpha.3 P95 is +63.7%, +8.6%, and +22.8% versus rc.2 at 10, 50 and 100 pages. The next step is to isolate MathLive mount/style work with unminified stacks and distinguish broader browser scheduling and frame jitter from editor commits. P1–P4 stay deferred.

## Alpha.4 print checkpoint

The editor-side pagination optimization is carried forward. Repeated the elapsed conversion benchmark with 20 measured rounds per size, on the same host, using rc.2, the alpha.3 checkpoint and the alpha.4 print build. Values are median / P95 in milliseconds.

| Pages | rc.2 | alpha.3 | alpha.4 | alpha.4 P95 vs rc.2 |
| ---: | ---: | ---: | ---: | ---: |
| 10 | 28.61 / 42.96 | 30.08 / 46.52 | 30.49 / 53.77 | +25.2% |
| 50 | 40.85 / 82.09 | 45.00 / 70.14 | 44.10 / 129.11 | +57.3% |
| 100 | 67.47 / 92.16 | 47.25 / 76.34 | 67.32 / 108.28 | +17.5% |

This session does not establish a new root cause. The changes exercised printing and document settings; the benchmark leaves print closed. Alpha.4 does not clear the 15% gate. Investigate browser scheduling separately from the MathLive mount and application work using the earlier CDP probe.

## Alpha.5 warm conversion checkpoint

The same Chromium host measured the final dollar keystroke through the appearance
of a math node. Each document has four short Arabic paragraphs per page, explicit
page breaks, and no frontmost sidebar or print preview. Each build took two
warm-up rounds and 20 alternating measured rounds at each size. Values are
median / P95 (minimum–maximum) in milliseconds.

| Pages | v0.6.1-rc.2 | alpha.4 | alpha.5 print/media checkpoint | alpha.5 P95 change |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 21.25 / 43.48 (11.11–44.44) | 27.18 / 57.70 (12.80–101.09) | 26.54 / 46.83 (12.54–66.97) | +3.34 ms (+7.7%) |
| 10 | 18.55 / 43.28 (10.76–60.04) | 34.45 / 55.69 (17.80–65.37) | 35.63 / 60.09 (12.56–63.42) | +16.81 ms (+38.8%) |
| 50 | 37.02 / 87.85 (11.98–89.06) | 40.38 / 62.43 (21.14–81.70) | 50.27 / 112.74 (23.42–176.40) | +24.90 ms (+28.3%) |
| 100 | 63.17 / 93.61 (17.22–94.61) | 54.11 / 75.17 (27.33–80.52) | 53.71 / 87.21 (20.95–90.34) | −6.40 ms (−6.8%) |
| 200 | 62.35 / 90.70 (51.95–101.36) | 82.23 / 100.48 (67.21–106.79) | 78.82 / 115.12 (59.44–123.75) | +24.41 ms (+26.9%) |

A separate Chrome DevTools Protocol trace used 12 conversions on 50 pages.
Median sums within each conversion window are below. Trace intervals can nest.

| Build | EventDispatch | UpdateLayoutTree | Layout | Paint | Pagination transactions |
| --- | ---: | ---: | ---: | ---: | ---: |
| v0.6.1-rc.2 | 31.32 ms | 2.24 ms | 2.53 ms | 0.85 ms | 24 |
| alpha.4 | 47.14 ms | 7.21 ms | 2.84 ms | 1.69 ms | 3 |
| alpha.5 | 47.44 ms | 6.92 ms | 2.89 ms | 1.70 ms | 3 |

All three builds mounted one MathLive field per conversion. Forced layout stacks
passed through its custom-element connection, including on the reference. The
alpha builds spend more time in event dispatch and style updates on the plain
document fixture. The 24-to-3 reduction in redundant pagination transactions is
preserved. These traces do not isolate which style rules or listeners explain the
remaining difference. The large difference between alpha.4 and alpha.5 P95 at
50 pages, despite near-identical trace medians, needs a controlled scheduling and
outlier investigation. The performance gate is open. Cold starts, other user
paths, memory retention, and component-by-component isolation are still pending.

### Selection-context follow-up

After suppressing unrelated selection renders, a new 20-round warm run on the
prioritized sizes measured median / P95 (minimum–maximum) in milliseconds:

| Pages | v0.6.1-rc.2 | alpha.4 | alpha.5 context changes | P95 change |
| ---: | ---: | ---: | ---: | ---: |
| 10 | 20.74 / 46.32 (9.38–55.55) | 29.79 / 47.23 (16.03–48.77) | 35.00 / 63.16 (18.81–64.86) | +16.84 ms (+36.4%) |
| 50 | 42.94 / 73.23 (12.51–77.92) | 44.74 / 82.63 (21.28–139.57) | 47.92 / 115.42 (17.94–123.68) | +42.19 ms (+57.6%) |

Skipping ordinary cursor updates addresses unnecessary React work. The
end-to-end measurements do not establish a conversion improvement. Continue
isolating MathLive connection/style work on an unminified build before changing
the editor's transaction or autosave contract.

### Alpha.11 measured equation conversion checkpoint

Alternating same-host Chromium runs used two warm-ups and 20 measured rounds
per version and size. Warm closing-dollar conversion elapsed time is shown
as median / nearest-rank P95 (ms).

| Pages | v0.6.1-rc.2 | alpha.11 | P95 change |
| ---: | ---: | ---: | ---: |
| 10 | 20.36 / 31.76 | 25.43 / 37.31 | +17.5% |
| 50 | 26.61 / 43.46 | 36.77 / 96.97 | +123.1% |

The 15% gate remains open. This measured warmed delimiter conversion only,
separate from PDF generation. The measurements are not evidence of a single
root cause or of iPad latency.

### Alpha.12 pagination traversal checkpoint

Alpha.11 traversed the top-level ProseMirror document for ResizeObserver
registration and traversed it again for pagination measurement. Alpha.12
reuses each DOM lookup to maintain the observer set. Measurement reuse and
layout invalidation are preserved. Break computation still walks the node list;
this is not a complete incremental pagination engine.

Chrome DevTools traces from the 50-page fixture compared 12 conversions in
each build. The median EventDispatch totals were 31.92 / 49.24 / 47.97 ms
(reference, alpha.11, alpha.12); median UpdateLayoutTree totals were
2.55 / 7.05 / 7.42 ms. All builds attached exactly one MathLive field per
conversion. The alpha builds issued three pagination transactions per
12 cycles versus 24 on the reference. The longest recorded candidate
forced layout passed through MathLive's connectedCallback. The trace
does not attribute the remaining style/event time to one component.
CI publishes the candidate trace in the print-compatibility bundle.

Alternating Chromium runs with two warmups and 20 measured conversions
per build and size yielded these elapsed times (median / nearest-rank P95,
with min–max), measured in the same run:

| Pages | v0.6.1-rc.2 | alpha.11 | alpha.12 |
| ---: | ---: | ---: | ---: |
| 10 | 21.96 / 37.08 (11.49–38.67) | 31.69 / 42.85 (17.52–46.40) | 34.02 / 55.44 (17.78–71.73) |
| 50 | 47.43 / 77.80 (15.73–77.88) | 55.27 / 76.85 (26.74–82.34) | 39.52 / 77.40 (25.55–112.06) |
| 100 | 61.68 / 84.18 (17.87–84.83) | 59.11 / 92.55 (25.48–100.89) | 49.23 / 89.70 (29.90–100.88) |

The 10-page case misses the 15% gate. The 50- and 100-page cases clear
that threshold in this run; the 112.06 ms maximum at 50 pages warrants
more sessions. Separately, the 100-page editing smoke verifies the
inspector, MathLive identity, edit, Undo and Redo. It is a correctness
test and gives no latency or physical-device guarantee.

Use `node experiments/benchmarkConversion.cjs OUTPUT.json VERSION=URL VERSION=URL`
with prebuilt local apps on an idle host to reproduce the same test category.
It records individual wall times and summary statistics. A second run using
this portable command again missed the 10-page gate: rc.2 20.31/41.86 ms,
alpha.11 28.33/54.22 ms, alpha.12 36.77/57.40 ms (median/P95). At 50
pages the corresponding results were 40.92/69.87, 43.49/80.64 and
39.22/59.51 ms. At 100 pages they were 43.04/82.50, 37.63/70.48 and
46.13/89.78 ms. These are separate observations and should not be pooled
with the preceding trace or the earlier instrumented run.

### Alpha.13 literal conversion cost and existing-field measurements

The 10-page DevTools traces (12 marked conversions per build) showed
reference vs alpha.12 median EventDispatch of 25.59 vs 33.98 ms and
UpdateLayoutTree of 2.04 vs 5.05 ms. Layout totals were 1.89 vs 1.86 ms.
Both attached exactly 12 MathLive fields. The longest observed forced
layout passed through MathLive's userSelect getter in both builds. These
nested events are not additive or a cold-start measurement.

The conversion preflight previously applied literal input to a temporary
EditorState and then dispatched that same input to the real view. The
updated common path preflights against input.doc with a Transform and
avoids the extra plugin pass. Non-text document endings retain the state
simulation because the trailing-paragraph plugin may append a node.
The real history boundaries and dispatch order remain.

Alternating Chromium, 20 measured closing-dollar rounds per build and
size, median / nearest-rank P95 (ms):

| Pages | v0.6.1-rc.2 | alpha.12 | alpha.13 |
| ---: | ---: | ---: | ---: |
| 10 | 22.87 / 42.26 | 32.98 / 73.52 | 30.09 / 47.46 |
| 50 | 46.26 / 75.73 | 53.39 / 74.00 | 34.29 / 77.75 |
| 100 | 52.97 / 85.40 | 41.72 / 72.85 | 54.37 / 94.89 |

The 10-page median still fails the 15% gate. The 50- and 100-page results
clear this threshold in this session. The fixed-cost trace identifies
extra event/style work, but does not attribute all remaining latency.

Set MATHPRESS_BENCHMARK_MODE=existing when running
experiments/benchmarkConversion.cjs to measure opening an existing
field, typing +1 into an exponent expression through two animation
frames, committing, Undo and Redo. This mode retains raw samples and
per-stage statistics. It covers the representative exponent path with
framework/automation overhead, not all equation structures or iPad.

A clean final-build comparison against rc.2 used 20 rounds per size for
the existing-field exponent path. Each cell is median / nearest-rank
P95 in ms. Input includes two RAF callbacks. These are end-to-end
automation times, not isolated durations inside MathLive.

| Pages / build | Open | Input to frames | Commit | Undo | Redo |
| --- | ---: | ---: | ---: | ---: | ---: |
| 10 rc.2 | 52.30 / 82.27 | 40.06 / 53.80 | 8.56 / 14.81 | 14.28 / 20.41 | 14.08 / 21.96 |
| 10 alpha.13 | 55.27 / 68.31 | 60.02 / 71.11 | 13.83 / 23.24 | 15.90 / 21.41 | 16.02 / 24.20 |
| 50 rc.2 | 60.41 / 104.95 | 46.45 / 63.66 | 9.78 / 33.05 | 13.69 / 33.41 | 18.94 / 31.41 |
| 50 alpha.13 | 82.56 / 136.63 | 66.25 / 85.72 | 12.26 / 25.23 | 16.46 / 27.13 | 15.39 / 30.20 |
| 100 rc.2 | 67.54 / 86.34 | 39.30 / 65.32 | 12.20 / 36.00 | 31.92 / 47.01 | 15.90 / 47.00 |
| 100 alpha.13 | 70.07 / 130.66 | 70.17 / 74.96 | 11.21 / 36.42 | 19.19 / 27.49 | 12.52 / 71.04 |

Input median misses the +15% reference gate at each size. A separate
preliminary three-build existing-field run overlapped unit tests and is
not used for acceptance. Fraction, radical and source-LaTeX performance
still require separate measurement.

## Alpha.14 editor subscription checkpoint

The application used to receive a new React document object on every committed
content update. The editor now publishes a current content snapshot to the save
scheduler and keeps the app's document settings independent. A MathLive draft
still updates its field locally until accepted; the app refactor does not address
MathLive's intrinsic input work, browser painting, or focus movement.

First measurements used a shared Chromium host with two warmups and twenty
recorded samples per version and size. Values are median / P95 in milliseconds.
These runs isolate the app subscription change before PDF/design changes.

| Operation and size | v0.6.1-rc.2 | alpha.13 | alpha.14 | Gate |
| --- | ---: | ---: | ---: | --- |
| Conversion, 10 | 25.39 / 44.24 | 32.97 / 51.54 | 35.16 / 49.90 | FAIL median |
| Conversion, 50 | 37.75 / 77.39 | 36.64 / 62.98 | 31.61 / 71.23 | PASS |
| Conversion, 100 | 63.44 / 84.75 | 56.25 / 88.38 | 48.44 / 99.63 | FAIL P95 |
| Existing exponent input, 10 | 42.93 / 62.90 | 62.81 / 98.32 | 65.95 / 84.32 | FAIL |
| Existing exponent input, 50 | 45.44 / 73.24 | 73.29 / 113.63 | 74.37 / 112.34 | FAIL |
| Existing exponent input, 100 | 77.36 / 110.00 | 96.62 / 233.42 | 105.90 / 208.53 | FAIL |

Existing equation input includes two animation frames; the stage measures opening,
input, commit, Undo and Redo independently. At 100 pages the median commit was
43.20 → 39.67 ms and Undo 41.22 → 23.27 ms, while the input median increased.
These measurements support separating the commit and input bottlenecks. Complete
the fraction, root and source-edit timing and the four appearance-mode runs.

### Alpha.14 final browser build

A second run used the corrected build at `d289180`: twenty measured rounds
and two warmups per version and size in Chromium. Milliseconds are median / P95.

| Operation and size | v0.6.1-rc.2 | alpha.13 | alpha.14 | Gate |
| --- | ---: | ---: | ---: | --- |
| Conversion, 10 | 23.27 / 34.42 | 33.68 / 58.48 | 31.46 / 51.84 | FAIL both |
| Conversion, 50 | 37.86 / 66.15 | 30.89 / 84.25 | 36.73 / 73.72 | PASS |
| Conversion, 100 | 58.81 / 85.93 | 55.29 / 88.55 | 49.62 / 99.77 | FAIL P95 |
| Existing exponent input, 10 | 40.28 / 52.65 | 61.94 / 80.03 | 61.02 / 94.26 | FAIL both |
| Existing exponent input, 50 | 56.14 / 88.91 | 73.57 / 104.20 | 66.82 / 98.70 | FAIL median |
| Existing exponent input, 100 | 40.20 / 75.82 | 72.43 / 100.44 | 82.74 / 115.12 | FAIL both |

The two rounds show considerable run-to-run spread, including the reference.
The 10-page median and 100-page P95 conversion failures persist, as do the
three existing-input median failures. Removing a redundant MathLive value
read and the shell's document subscription are insufficient to close the gate.

### Alpha.15 publishing changes

Frame drawing and logo cleanup do not run in MathLive. Background cleanup
is explicit and caps the work surface at 1600 pixels per side. Existing PDF
tile and compression settings are preserved. The alpha.14 performance and
v0.6.1-rc.2 acceptance gates remain open; this section does not supersede them.

Chromium, 10 pages, 20 measured rounds plus two warmups, milliseconds
(median / P95). The reference was the published alpha.14.1 artifact.

| Configuration | Existing exponent edit |
| --- | ---: |
| alpha.14.1 reference in the first comparison | 64.10 / 113.32 |
| alpha.15 Royal Glass before the CSS adjustment | 124.78 / 188.05 |
| alpha.15 normal in the low-effects comparison | 127.40 / 184.05 |
| alpha.15 low effects in that comparison | 41.01 / 64.68 |
| alpha.15 normal in the two-rule comparison | 123.89 / 144.19 |
| alpha.15 one stage gradient and no header backdrop blur | 44.44 / 67.30 |

The controlled two-rule change was injected into the same build. It
preserved the Royal header colors, gold accents and paper styling. Ship
those two changes for the light workspace. This test does not separate
the contribution of each rule or establish the long-document/reference
release gate. In the first comparison, dollar conversion median / P95
was 33.28 / 55.47 in alpha.14.1 and 31.80 / 60.09 in alpha.15.

### v0.8.0-rc.1 acceptance

Performance gates remain open until the same-host reference matrix and the
required long PDF repetitions demonstrate the thresholds. Previous
alpha.15 results are diagnostic inputs, and do not prove RC acceptance.

## RC.2 investigations

In RC.1, typed delimiter conversion published the literal input and converted math through two view updates. RC.2 preserves the two undo steps but appends the conversion within the same ProseMirror application cycle when the candidate document matches. This removes the intermediate editor view update. Keep tracing document and pagination events separately, since the history still contains both transactions.

RC.1 spent a median 59.25 s cloning and preparing fonts for the 200-page 300 DPI workbook, versus less than 1 s assembling the PDF. The snapshot library cloned the live application document per page and repeated stylesheet injection and a second clone font wait. RC.2 stages a single page in a dedicated document and still waits for staging fonts and uses the library's clone readiness. Compare export time and file size with the same MathDoc and DPI. Sampled JS heap excludes native canvas memory.

## RC.3 persistence batch

This batch changes when IndexedDB writes occur. It coalesces queued work and reads the MathLive draft only when preparing a checkpoint. Use fresh, serial runs against RC.2 and the original performance reference before making a performance claim.

## RC.7 editable cover checkpoint

Chromium 156 on Linux, the same A4 workbook with ten body pages, rasterized at 300 DPI. One observation per build, sequential. Time includes the wait for preview plus the wait for a downloadable PDF. It excludes downloading and validating the output. Both covered files contained eleven A4 pages and passed the body DPI and raster coverage checks.

| Build | Preview | Export until file ready | Combined | Sampled peak JS heap | Sampled browser process-tree RSS |
| --- | ---: | ---: | ---: | ---: | ---: |
| 3fd9095, with cover | 2.254 s | 4.711 s | 6.965 s | 35.2 MB | 1,139 MB |
| Single PDF assembly, with cover | 2.188 s | 4.097 s | 6.285 s | 41.2 MB | 1,108 MB |

On the uncovered baseline, preview plus export took 6.306 s. Export instrumentation recorded 1.552 s of HTML cloning, 0.774 s of raster work after cloning and 0.546 s of encoding. On the covered baseline, the old second read/write pass occurs outside the raster timing callback. On the candidate its replacement is included in embed and serialize timing, so those two stage values are not directly comparable. Process-tree RSS includes shared pages and is not unique memory. These samples do not establish a repeatable gain, a memory reduction, or compliance with the four-second target. The 50/100/200-page and device gates remain open.

## Hybrid alpha.2

The seven-page mixed fixture checks page order, dimensions and successful output in three print modes. It is not a benchmark of PDF throughput or memory. Existing RC.7 time and memory measurements remain historical, pending a controlled hybrid benchmark.

### Alpha.3 validation scope

The twelve-page fixture confirms ordered publishing across three print modes. It has not established 10/50/100/200-page throughput or peak memory. Existing RC.7 benchmarks are not alpha.3 evidence.

One cold Chromium 156 Linux run of the alpha.3 booklet (11 body sheets plus a front cover, 300 DPI) measured 0.414 s for preview and 3.495 s for generation, 3.909 s total, excluding download and verification. The file was 993,461 bytes. Sampled peak JS heap was 22.2 MB and aggregate browser-process RSS was 958 MB. RSS includes shared pages and is not unique memory. This fixture is not comparable to the earlier RC.7 workbook. Repeats and 50/100/200-page stress runs remain pending.

### Alpha.4 ladder reference run

One Chromium export per variant at the same 600 DPI and color mode. Alpha.3 exported one page in 3,347 ms and 1,269,242 bytes; the first alpha.4 verification exported one page in 3,148 ms and 1,343,067 bytes. Both use different mathematical content. These measurements are not an isolated benchmark of pagination, encoding, or throughput. No file-size or memory improvement is established.

### Attached ladder reconstruction comparison

One sequential local Chromium export per build used the same reconstructed MathDoc and color mode at 600 DPI. Both produced two pages with 882/971 and 330/971 viewport pixels used. The baseline produced 1,734,176 bytes in 4,797 ms and the development build 1,734,134 bytes in 4,860 ms. Metadata differs between builds. No speed, compression or pagination improvement follows from this result. The 10/50/100/200-page and peak memory series remains outstanding.
