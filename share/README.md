# Sharing

Heimdall shares what devices have, and gets it where it is needed: processors, memory, the connection, places on disk. Hyphae is the protocols underneath.

**The test:** is it about *how* two devices speak safely? Hyphae. Is it about *who gets what, when, and by which way*? Heimdall.

| Hyphae: the protocols | Heimdall: sharing and delivery |
|---|---|
| keys, sealing, who is let in | what runs now, what waits, what is slowed |
| how a message or a piece is carried | which device does a piece of work |
| the routes there are: relay, mailbox, direct, radio | which route a delivery takes, and how much of the connection it may use |
| the log and its entries | what was tried, what difference it made |

Heimdall never opens what it carries.

## The rule it lives by

The device manages itself, unless Heimdall can show that stepping in helps. Each way of stepping in is compared, while it runs, with leaving things alone. One that shows no difference stands aside and is tried again later. Replies to the person always go first.

## What is here

| file | what it does |
|---|---|
| `load.mjs` | heavy work waits in one line; starts when the person would not notice |
| `worth.mjs` | compares each way of stepping in with not stepping in |
| `left.mjs` | ends browsers and servers that tests left open |
| `line-share.mjs` | how much of the connection large transfers may use |
| `mover.mjs` | keeps what is likely to be read next on a faster place. Simulated only: nothing calls it yet |

Each needs only Node, and nothing from another repo. `npm run test:share` runs their tests; those that measure time are in `test-timed/`, since a crowded machine can fail them.

**It comes with every instance:** `instance.json` at the top of this repo is all an instance asks of a part (Pharos `instance/README.md`). It offers the files above by role (`share.line`, `share.worth`, `share.left`, `share.connection`). No other part asks for them yet.

    node share/load.mjs -- 'command'     wait for a turn, then run it
    node share/load.mjs --show           what runs, what waits
    node share/load.mjs --worth          what stepping in was good for here

## Not here yet

- **Work put in by one device and done by another** (`queue.mjs`, `job-book.mjs`). They need Pharos, and must be handed it.
- **The farm**: jobs sent to a server, large files by the fastest way. Not published.
- **What runs in the other parts of this repo** (`src/`: a model on a borrowed device; `bridges/`: carrying between logs) does not use this folder yet.

These files came from Foldbase (`app/hyphae/`) on 2027-01-01. Foldbase still holds its own, which should follow these once that is set up. Until then, change both.
