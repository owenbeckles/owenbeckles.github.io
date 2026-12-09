# owenbeckles.github.io

My personal site. Plain HTML, CSS and a little JavaScript, no build step.
GitHub Pages serves the `master` branch as it is.

## Files

- `index.html`: the whole site
- `assets/css/site.css`: styles (the phone layout is the `max-width: 760px` block)
- `assets/js/site.js`: the rotating headline, the job queue card, the experience dropdowns and the phone menu
- `assets/js/motion.js`: the motion layer (dot field, cursor, scroll reveals, draggable stickers and the rest)
- `assets/img/`: photos
- `resume.html`: the resume as a page, sized to one US Letter sheet
- `resume.pdf`: the same resume, printed from `resume.html`

## Motion

All the animation beyond the basics lives in `assets/js/motion.js` and the
"Motion" block of `site.css`, and only turns on when the `fx` class is on
`<html>`. A small inline script in `index.html` adds that class before first
paint, unless the visitor has reduced motion set, and takes it off again if
`motion.js` fails to load, so nothing stays hidden. To see the site with no
motion, turn on reduced motion in your OS settings.

## Run it locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Update the resume PDF

Edit `resume.html`, open it in Chrome, Print, then Save as PDF with
margins set to None and headers and footers off. Save over `resume.pdf`.

## Custom domain

There is no `CNAME` file right now, so the site serves at
https://owenbeckles.github.io. To use a custom domain, add its DNS records
first, then set the domain under Settings, Pages (which adds the `CNAME` file).
