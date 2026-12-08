# How to update The Ranch website

You only ever need to change **two files**. Everything else looks after itself.

| To change... | Open this file |
|---|---|
| Dishes, prices, allergens, weekly specials | `menu.txt` |
| Opening hours, or a notice like "Closed for Christmas" | `hours.txt` |

Both are plain text. Open them in Notepad (right-click the file, then **Open with**, then **Notepad**). The instructions are written at the top of each file.

## The menu, in 30 seconds
- Each section starts with `==`, for example `== Burgers`.
- One dish per line, with the parts split by `|`:

  `Classic Ranch | Beef patty, tomato, crispy bacon | €14.50 | 2,3,8 | GF`

  That's **name | description | price | allergen numbers | tags**.
- Tags: `GF` gluten free option, `V` vegetarian, `VG` vegan, `HOT` spicy.
- Change the `UPDATED:` line to today's date, so customers can see the menu is current.
- Lines starting with `#` are notes to you. They never appear on the website.

## Doing it with Claude
You can ask Claude to make changes for you. Open Claude in the website's folder and say something like:

> Read HOW-TO-UPDATE.md. Then update menu.txt: the Classic Ranch is now €15, add a new burger called "The Metal Man" (beef patty, black pudding, cheddar, €15.50, allergens 2,3,8), and set this week's specials to a fish chowder at €9.50.

Or for hours:

> Read HOW-TO-UPDATE.md. In hours.txt, add a notice saying we're closed from 24 to 26 December, and change Sunday to 12:30 to 9pm.

Claude should only change `menu.txt` and `hours.txt`. If it wants to change anything else, say no and ask Adam.

## Getting changes online
[To be set up by Adam once the website is live. It will be a simple "save and upload" step.]

## If something looks wrong
- **A dish doesn't show:** check it's under a `==` section line and has `|` marks between its parts.
- **The hours look odd:** times must be in 24-hour format, like `16:00-21:00`, or the word `closed`.
- **Still stuck:** message Adam.
