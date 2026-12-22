# Mitansh Shringi, personal website

A static site: HTML, CSS and plain JavaScript, no build step, served by GitHub Pages.

A 3D record player plays on every page. Its grooves are the 641 files of the three projects, so pointing at one names a file and clicking opens it. 20,000 dots, one for each target microbe in the MapmyGenome pipeline, live in the grooves and climb out to build a new shape for each part of the story. Between pages they sink back in, the record lies flat and rolls on.

- `index.html`: who I am, in five scenes (`home.js`)
- `experience.html`: the MapmyGenome pipeline step by step, and a race between the two parsers (`experience.js`)
- `projects.html`: a playable story per project (`stories.js`), then the repo itself as a record with a file reader (`projects.js`, `reader.js`)
- `education.html`: seven courses, each acted out by the dots (`education.js`)
- `interests.html`: a drum machine, a racing car, a neural net and sorting algorithms (`interests.js`)

Shared by every page:

- `forms.js`: the shapes. Each one places the same 20,000 dots.
- `cloud.js`: the record player and the dots, drawn with WebGL 2. A scene picks its shape with `data-form`.
- `city.js`: the skyline behind it
- `assets/letters.json`: the 3D letters on the rim
- `script.js`: the record artwork, the cursor, the sound and pause buttons, and page changes
- `data/projects.js`: a snapshot of the repos (file trees, languages, READMEs). File contents load from GitHub when opened.

Fonts: Oranienbaum and Alegreya Sans, both under the SIL Open Font License (`assets/fonts`).

Run it with `python3 -m http.server` and open http://localhost:8000.
