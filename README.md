# Ruhin Zaidi: portfolio

A one-page portfolio in black, violet and silver, built around one metal sculpture.
From the front it is an R. From the side it is a Z.

## The sculpture

It is made by cutting the outline of an R through a block from the front, then the
outline of a Z through it from the side. What is left shows both initials.

| Section | What it does |
|---|---|
| Top and Contact | Turns between R and Z, on its own or with a click |
| About and Skills | Lights up in violet when a highlighted word or skill group is pointed at |
| Experience and Projects | Crosses the screen, twisting as it moves |
| Research | Opens to show a lattice, a regular grid of points |

The lattice is there for a reason: the security of Kyber and Dilithium, the
post-quantum methods in the research papers, rests on hard problems about lattices.
The same lattice lights up around the cursor.

## Open it

Double-click `index.html`. Nothing needs installing, and it works offline
(the links to papers and projects need the internet).

## Files

| File | Purpose |
|---|---|
| `index.html` | The content, and the sculpture's position for each section (`data-pose`) |
| `style.css` | Layout, colours, phone layout and print layout |
| `signature.js` | Makes and draws the sculpture |
| `site.js` | Scrolling, menu, lattice cursor, demonstrations, picture viewer, copy and print buttons |
| `resume.js` | Builds the résumé PDF from the text on the page |
| `img/` | Portrait and screenshots |
| `fonts/` | Archivo typeface |
| `lib/` | Three.js (3D) and jsPDF (résumé), with their licences |
| `git-lab.sh` | Sets up a Git repository and pushes it to GitHub, explaining each command |

## Change the content

- **Text:** edit it directly in `index.html`.
- **Pictures:** put the file in `img/` and change the matching `src` and `data-full`.
- **Résumé:** it updates itself from the page. A project's one-line summary is its `data-resume`.
- **Sculpture position:** edit `data-pose`. `x` and `y` run from -0.5 to 0.5 across the
  screen, `size` is a share of the screen's shorter side, `turn` runs from 0 (R) to 1 (Z),
  and `lattice` runs from 0 (closed) to 1 (open). `data-small` is the same for phones.

## Put it on GitHub

1. Create a new, empty repository on GitHub, without a README.
2. In Git Bash, inside this folder, run:

   ```
   bash git-lab.sh
   ```

3. Enter a name, email and the repository link, then press Enter to move through the steps.

## Accessibility

The site can be used with a keyboard, respects the "reduce motion" setting, and still
shows all its content if 3D graphics are not available.

## Credits

- [Three.js](https://threejs.org), MIT licence
- [jsPDF](https://github.com/parallax/jsPDF), MIT licence
- [Archivo](https://fonts.google.com/specimen/Archivo) by Omnibus-Type, SIL Open Font License
