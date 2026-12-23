# December 23: reconstructed ClearCalc Pages Worker (preview validated)
Preview: https://worker-replacement-dec23.clearcalc-tools.pages.dev/
Build: npm ci; CLEARCALC_ADSTERRA_PILOT=1 npm run build
Based on public GitHub main 0daf271d6cb7f0d2fd051e81859dc438dc5431b3
plus the reconciled homepage, sales-tax fix, six targeted calculator edits,
and public live banner markup. GitHub public/_worker.js in main only redirects
the old hostname and forwards assets; it does not implement /_ads/eligibility.
The supplied service_worker_bin_prod.js belongs to a browser extension and was
not used. This Worker is new code derived from the verified public responses.

Preview uses the actual reconstructed module, but prohibits third-party ad
and analytics loads via CSP and adds noindex. Eligibility matches production
in the checked region for no signal, GPC, and DNT. The fallback is conservative
consent everywhere; the old policy for every region cannot be inferred. No
vendor was contacted. No synthetic ad impressions were generated.
Production 9d5f871c-8533-416b-a17d-532e1ca92f9f and GitHub main unchanged.
The new Worker should not be called a bit-for-bit restoration or promoted
without documenting regional differences and confirming Analytics transport.
Keep the existing production deployment available for rollback.

QA: 215 non-browser tests (includes 21 Worker/redirect tests); 23 HTTP checks.
The six updated calculator pages are reachable with production canonicals.
The excluded browser Analytics cases are not claimed verified by this run.

## Dec 23 20:00 local candidate
All 302 calculator pages now have a real category breadcrumb plus matching three-step structured breadcrumb data. The international tax hub is grouped by country with all links retained. Targeted concise Sales Tax and Stamp Duty search intent copy, Hours duplicate sample cleanup, Georgia reader-facing copy and OPM/White House Dec 24 closure explanation. The calculator engine, ads frame content and sitemap remain unchanged relative to the earlier reconciled candidate except for the six previously tested corrections. Verified 318 generated canonical pages, 318 unique titles and descriptions, 302 breadcrumb paths, 303 body changes from the morning build and no ad-slot markup changes; 219 isolated tests plus offline 390px mobile fixture QA for the same £270k calculation, analytics queue and withdrawal on baseline and candidate. Real Google ingestion not tested; remote vendor traffic blocked.
Preview ONLY: original production Worker country/consent behavior still not recovered. Do not promote until a compatible Worker is verified or a distinct change is authorized. Source and exact dist archives kept together.

## Dec 24 regional policy reconciliation
Observed production /_ads/eligibility with geographically distributed HTTP-only probes: 122 country/territory codes, 88 automatic, 34 consent. GPC and DNT tested from US, GB, DE, SA returned off; US Los Angeles, New York and Miami returned automatic. Only the JSON endpoint was accessed, never ad scripts or GA. The Worker uses trusted request.cf.country and restores the observed automatic modes; missing/unverified geography remains consent-first. This is measured reconstruction, not recovered source or legal certification for every possible country. The preview still isolates vendor traffic. No country is excluded from showing banners after its applicable privacy choices. Keep prior deployment available for rollback and verify new production mode endpoint and SEO pages after release.
Browser CI testing now uses a deterministic offline gtag fixture and aborts all other external browser requests. All six browser tests (including sanitized payloads, consent withdrawal, mobile layout and calculation forms) passed with Chromium. This verifies app behavior and guards, not real GA ingestion. A fresh referrer page and calculator page each have one distinct initial view, and no new view after calculator query changes.
