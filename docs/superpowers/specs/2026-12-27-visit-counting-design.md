# Counting visits

**Why:** see how many people visit the site, roughly where they come from, and what they use. Not who they are: that cannot be known without accounts, and is not wanted.

**Approaches**
- GoatCounter (chosen): free at this size, no cookies, does not store IP addresses, and counts taps as well as visits.
- Cloudflare Web Analytics: also free, but no documented way to count taps.
- Visits only: simpler, but the site is a single page, so it would give one number.

**What is counted**

| Name on the dashboard | When |
| --- | --- |
| `/pocket-merchants/` | The page is opened. Anything after `?` in the address is left out of the name |
| `merchant: <name>` | A merchant is opened in the list or on the map |
| `google maps: <name>` | A Google Maps link is opened |
| `category: <name>` | A category is turned on |
| `near me` | "Near me" is tapped on, whether or not a location is found |

GoatCounter counts each of these once per visitor in about 8 hours.

**Never counted:** what people type in search, their location, or anything that identifies them.

**Rules**
- The site works the same when the counter is blocked.
- The Privacy text in the footer changes together with what is counted.
- The counting script is served from this site (`vendor/goatcounter.js`, version 5, unchanged), so no outside script runs here.
- The counter is off until the GoatCounter address is filled in, in two places in `index.html`: `data-goatcounter` and `connect-src`.

**Left out:** a public counter on the page, custom dashboards, and recording of single visits.
