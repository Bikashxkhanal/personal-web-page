# Bikash Khanal — Portfolio

Personal site for **Network & Linux Engineer** positioning (Vite + React + Tailwind).

**Live:** [bikashkhanal07.com.np](https://bikashkhanal07.com.np)

## Edit content

All profile copy, boot lines, terminal script, projects, and contact text live in one file:

```
src/data/siteData.js
```

Look for `(EDIT)` comments for placeholders (LinkedIn URL, cert exam status, project GitHub links, email if needed).

## Contact form (EmailJS)

The form uses `@emailjs/browser`. Credentials are in `src/constants.js` (gitignored):

```js
YOUR_SERVICE_ID   // EmailJS service ID
YOUR_TEMPLATE_ID  // EmailJS template ID
YOUR_PUBLIC_KEY   // EmailJS public key
```

1. Create a free account at [emailjs.com](https://www.emailjs.com/).
2. Add an email service + template (fields: `from_name`, `user_email`, `subject`, `message`).
3. Put the IDs in `src/constants.js` (copy from an older deploy if you already have them).

## Scripts

```bash
npm run dev       # local
npm run build     # production build
npm run deploy    # GitHub Pages (gh-pages)
```

## Theme

Dark (terminal green) is default. Toggle in the navbar; choice is stored in `localStorage` (`portfolio-theme`) and respects `prefers-color-scheme` until the user picks manually.

## Project document viewer

Each project card opens a macOS-style document window. The PDF is embedded with the browser's native PDF viewer using an `<object type="application/pdf">`; if inline display is unsupported, the object fallback offers open and download links. Projects without a PDF show an explanatory empty state. Add a PDF to `public/` and set `detailPdf` on that project in `src/data/siteData.js`, for example `detailPdf: "/project-pdfs/network-lab.pdf"`.

Visitor counts and ratings use Supabase RPC because this portfolio deploys as a static GitHub Pages site. Run `supabase/project-stats.sql` in the Supabase SQL editor, then set these Vite build environment variables:

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

The browser calls `project_view`, `project_rate`, and `project_stats` through Supabase REST RPC. `project_views` and `project_ratings` use `(project_id, visitor_id)` primary keys; a rating of 0 deletes that visitor's rating. The RPCs validate project IDs and half-star ratings and enforce a one-second write interval per visitor/project. The anonymous UUID is stored in localStorage; only the UUID and project ID are sent. No personal data or IP address is stored. Without Supabase configuration, the viewer still works and hides unavailable server stats.

### Manual viewer checklist

- Open and close with the red control, Escape, and backdrop click; verify focus returns to the card.
- Minimize to the dock chip and restore; maximize and restore.
- Use the browser's built-in PDF controls; if inline viewing is unavailable, verify the open and download fallback links.
- Open a project twice with the same browser profile; unique count should only increase on the first view.
- Submit, change, and clear a half-star rating; verify the average/count in the viewer and project card update immediately.
- Check narrow mobile layout, both site themes, keyboard focus, and reduced-motion preference.
