# Mitansh Shringi — personal website

A static site (HTML, CSS and vanilla JavaScript, no build step) served by GitHub Pages.
The layout follows the [Magic UI portfolio template](https://github.com/magicuidesign/portfolio) (MIT)
with a shadcn/ui violet-on-black theme, rebuilt without React so it deploys as plain files.

Pages (switch with the top tabs or the dock at the bottom):

- `index.html`: home, with about, work, education, skills, projects and contact
- `experience.html`: work experience, education, highlights and toolkit
- `projects.html`: an explorer for each project's GitHub repo, with a zoomable file map,
  a file browser that loads code live from GitHub, a commit timeline and the README
- `interests.html`: Formula 1, hip hop, AI/ML and algorithms as interactive toys

Interactive touches: a custom cursor with hover labels, magnetic buttons, a particle network and
a name that dodges the cursor, an avatar that bursts into pixels, 3D-tilting cards, flickering grids
and a dock whose icons magnify.

`data/projects.js` is a snapshot of the repos (file trees, commits, contributors, READMEs) taken from
the GitHub API, so the explorer does not hit GitHub's API rate limit; only file contents are fetched live.

Run it locally with `python3 -m http.server` in this folder and open http://localhost:8000.
