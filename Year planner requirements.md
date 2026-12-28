# Year planner requirements

Dec 28, 2026 · @Josh

## Overview

The year planner is a private website where Joshy and their fiance collect the things they want to do in a year as tiles on a shared canvas. They drag each tile between columns as plans take shape.

- **Users:** two people, sharing one set of boards with equal rights to edit everything.
- **Where it runs:** a web browser, designed for computers first.
- **Pages:** Months, Status, Activities and Goals. The first three show the same tiles in different columns, and Goals is separate.
- **Scale:** a small personal tool, so simple choices win over flexible ones.

Requirements are numbered so they can be referred to while building and checking. “Must” marks what the first version needs, and “should” marks what can follow.

## Look and feel

The planner should feel like a board in [Excalidraw](https://github.com/excalidraw/excalidraw/), an open source whiteboard with an infinite canvas and a hand-drawn look. Unlike a blank whiteboard, tiles snap into columns to keep the board tidy (A1).

![Diagram: One tile shows up on all three board pages (example tile on the Months, Status and Activities pages)](images/chart-f2fb1af4a6941e93.png)

*The text below describes the image above and may be incomplete or inexact.*

+ Months page
  + Someday
  + January
  + February
  + March
    + Weekend hike
  + to December
+ Status page
  + Ideas
  + Let’s do it
  + In planning
    + Weekend hike
  + In progress
  + and three more
+ Activities page
  + Travel
  + Date nights
  + Outdoors
    + Weekend hike
  + Food
  + and more

The example hike is planned for March, is in planning, and counts as Outdoors. It is one tile seen three ways.

| ID | Requirement |
| --- | --- |
| L1 | Each page must be an open canvas that people can pan and zoom, with a button to fit the whole board on screen. |
| L2 | Columns and tiles must have a hand-drawn look, with sketchy outlines and handwriting-style titles. |
| L3 | Notes and other longer text must use a plain, easy-to-read font. |
| L4 | Controls should sit in a small floating toolbar, leaving most of the screen to the board. |
| L5 | While a tile is dragged, the column it will land in must be highlighted. On release, the tile must snap into place. |
| L6 | Details must open over the board, so closing them returns to the same spot and zoom level. |
| L7 | People should be able to undo and redo recent changes. |
| L8 | The app should offer light and dark modes, as Excalidraw does. |

## What the app does

Every tile is one shared item. Its month, status and activity type decide which column it sits in on each board page. Codes such as (A1) point to the Assumptions section.

### Tiles

| ID | Requirement |
| --- | --- |
| T1 | Either person must be able to add a tile from any board page by typing a title. |
| T2 | A new tile must take the value of the column it was added in. Its other values start as Someday, Ideas and No type yet (A3). |
| T3 | The title must be the largest text on the tile and readable without opening it. |
| T4 | Clicking a tile must open its details: title, notes, month, status, activity type, links, a photo and a rough cost. Only the title is required. |
| T5 | Dragging a tile to another column must update its month, status or activity type, depending on the page. |
| T6 | Changing month, status or type in the details must move the tile to the matching column. |
| T7 | A tile added, changed or deleted on one board page must show the same way on the other two. |
| T8 | Either person must be able to delete a tile, with a chance to undo. Dropped is a status, so dropped tiles stay on the board. |
| T9 | Tiles should be draggable up and down to reorder them within a column. |

### Board pages

| ID | Requirement |
| --- | --- |
| P1 | The Months page must have 13 columns: Someday, then January to December. Someday holds tiles with no month. |
| P2 | The Status page must have seven columns, in this order: Ideas, Let’s do it, In planning, In progress, Completed, Dropped, Would do again. |
| P3 | A tile must have exactly one status, so moving it to Would do again takes it out of Completed. |
| P4 | The Activities page must start with six columns: Travel, Date nights, Outdoors, Food, Home projects, Friends and family. |
| P5 | Either person must be able to add, rename or remove an activity type. |
| P6 | Removing a type must keep its tiles and move them to a No type yet column (A3). |
| P7 | All pages must present items as tiles, never as a plain list. |

### Goals page

| ID | Requirement |
| --- | --- |
| G1 | Goals must live on their own page and must not appear on the three board pages. |
| G2 | Either person must be able to add, edit and delete goal tiles with a title and notes. |
| G3 | A goal may have a target, such as “hike 5 times”. |
| G4 | A goal with a target must show its progress, such as 2 of 5, and either person must be able to update the count by hand. |
| G5 | A goal without a target must have a simple way to mark it done. |

### Years

| ID | Requirement |
| --- | --- |
| Y1 | Each year must have its own board, covering all three board pages and its own goals (A5). |
| Y2 | Either person must be able to start a new year’s board and switch between years. |
| Y3 | Earlier years must stay viewable. |
| Y4 | When starting a new year, the app should offer the unfinished tiles from the last one and carry over only those chosen (A2). |

## Sharing, privacy and reliability

Both people see the same boards, and nobody else can open them.

| ID | Requirement |
| --- | --- |
| Q1 | Each person must sign in, and only the two approved accounts can see or change anything. There is no public sign-up. |
| Q2 | Both people must have the same rights to add, edit, move and delete. |
| Q3 | Changes must save automatically, with no save button. |
| Q4 | One person’s change should appear on the other’s open screen within about 5 seconds, without a refresh. |
| Q5 | If both edit the same detail at once, the latest save wins. Edits to different details of a tile must both be kept. |
| Q6 | If a change can’t be saved, the app must say so and keep what was typed. |
| Q7 | The app must work in current versions of Chrome, Edge, Firefox and Safari on a computer. |
| Q8 | Dragging and panning should stay smooth with 200 tiles on a board. |
| Q9 | Everything drag does must also be possible from the tile’s details, so the app works without a mouse. |
| Q10 | Boards and photos should be backed up daily. |

The numbers in Q4 and Q8 are proposed targets, chosen to suit two people using the app.

## Assumptions

These fill gaps in what has been decided so far. Joshy should correct any that are wrong.

| ID | Assumption |
| --- | --- |
| A1 | The Excalidraw request is about look and feel. Tiles still snap into columns, and free drawing is not included. |
| A2 | Unfinished tiles can be carried into a new year, chosen one by one. Unfinished means any status except Completed, Dropped and Would do again. |
| A3 | Tiles with no activity type sit in a No type yet column on the Activities page. |
| A4 | The months and the seven statuses are fixed. Only activity types can be changed. |
| A5 | Goals belong to a year, like tiles do. |
| A6 | The first board is for 2027. |
| A7 | Rough cost is a single amount in US dollars. |
| A8 | Each tile holds one photo and any number of links. |

## Not in the first version

- Public sign-up, extra users or admin tools
- A phone app or a layout designed for phones
- Free drawing, shapes and arrows on the canvas
- Goal progress that counts tiles automatically
- Reminders, calendar sync and budget totals

## Ready when

The first version is ready when both people can do all of these on their own computers:

- [ ] Add a tile in March on the Months page and find it under Ideas on the Status page
- [ ] Drag that tile to In planning and see the change on the other person’s screen
- [ ] Open a tile, fill in every detail, reload the page and find it all saved
- [ ] Add, rename and remove an activity type without losing any tiles
- [ ] Add one goal with a target and one without, then update both
- [ ] Start a new year, carry over one chosen tile and still open the old year
- [ ] Confirm that someone without an approved account can’t see anything
