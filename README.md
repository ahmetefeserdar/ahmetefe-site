# Ahmet Efe's portfolio

Next.js App Router, React, TypeScript and a static export hosted on Cloudflare.

## Development

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Run `npm run lint` and `npx tsc --noEmit` for checks.
`npm run build` (also `npm run export`) generates the static site in `out/`.
Deploy that directory; `next start` is not supported by this static-export setup.

## Deployment

Merging to `main` does not publish the site. On GitHub, open Actions, choose
**Deploy to prod** and press **Run workflow**. It checks and builds `main`, then
uploads `out/` to Cloudflare Pages.

It needs two repository secrets, `CLOUDFLARE_API_TOKEN` (permission: Account,
Cloudflare Pages, Edit) and `CLOUDFLARE_ACCOUNT_ID`. Automatic production
deployments must be off in the Pages project, under Settings, Build, Branch control.

## Structure

- `app/`: pages, metadata, icons and `globals.css`.
- `app/components/`: the parts of the main page.
- `app/data/`: the photo list, its places and its statistics.
- `app/lib/`: helpers for image sizes, gallery links and colours.
- `app/minolta-xd/`: the interactive 3D camera at `/minolta-xd`, with its models, photos and sound. See [its notes](docs/minolta-xd.md).
- `test/`: checks for the gallery and the camera page. Run them with `npm test`.
- `public/`: assets used by the live website, including generated gallery and gear images.
- `assets/photography/`: original photo masters, excluded from the deployed site.
- `assets/gear/`: original product photos, full-size cutouts and source attribution.
- `assets/thesis/`: supporting thesis images and the full-size teaser master.
- `assets/brand/`: full-size logo mark and social preview masters; `public/` holds the compressed copies.
- `scripts/`: image preparation tools.
- `docs/`: project notes, including [future gear grouping](docs/gear-roadmap.md).
- `.next/`, `out/`, `node_modules/`: generated, ignored directories.

## Image preparation

Install Python dependencies in a virtual environment:

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r scripts/requirements.txt
python scripts/prepare-frames.py
python scripts/prepare-gear-cutouts.py
```

Gallery derivatives are 640 and 1280 pixels wide; lightbox images have a 2400-pixel
longest edge. Gear icons are generated from `assets/gear/` into `public/gear/icons/`.
Commit generated public assets along with changes to their preparation scripts.
Normal builds use these checked-in assets and do not require Python.

## Adding photos and rolls

Add the three WebP sizes and a frame record in `app/data/photos.ts`. Use a new permanent
numeric source ID and filename. A file upload alone does not add a gallery entry.

- Set `collection` to a stable trip or series slug. Reuse the slug for later additions.
  Add an entry to `shoots` for a custom title, note and cover. Older date-shaped slugs
  are permanent URLs. Only the slug controls membership.
- For film, create one FilmRoll object per physical cartridge with a unique string ID
  such as `"02"`, stock, format, title and note. Reference that object in each frame's
  `film` field. Reuse it across dates and trips, even for scans added much later.
  Use a fresh ID for another cartridge of the same stock. Omit film on digital frames.
- Set each frame's actual location, camera, lens and capture day (e.g. 30 Oct 2026).
  Use capture order within a day. Date ranges, gear, locations, counts, roll library
  and statistics are calculated from published frames. The regional map currently
  has pins for Switzerland and Istanbul.
- Test grouping with `npm test`.
