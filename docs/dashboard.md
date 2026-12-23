# Dashboard

The dashboard sums up Manifold on one page, mostly as charts: how much you and your agents wrote, what the stored data is made of and how it grew, where your map notes are, what changed last, and who and what has access. It is the page you land on after signing in. **Dashboard** at the top of the sidebar and **Go to Dashboard** in the command palette open it.

Under the title stand the version of Manifold, when the server started, the memory it uses and the time of the measurement. **New Note**, **Upload File** and **Search** beside the title start the most common tasks.

The page is measured when it opens. One number is collected in the background: once a day Manifold notes the size of the database and of the uploads, which is what the storage history is drawn from. Data Sources and the vault have no card, so nothing about your secrets shows here.

## The tiles

A row of tiles opens the page with one number each; a tile is a link to the page its number sums up.

| Tile         | The number                        | Under it                                | The small line                         |
| ------------ | --------------------------------- | --------------------------------------- | -------------------------------------- |
| **Services** | Your services                     |                                         |                                        |
| **Notes**    | The notes outside the trash       | How many changed in the last seven days | Note revisions per day, last 30 days   |
| **Memories** | The memories outside the trash    | How many are pinned                     | Memory revisions per day, last 30 days |
| **Files**    | The uploaded files, wherever kept | Their total size                        | Files added per day, last 30 days      |
| **Sessions** | The browsers signed in now        | The API keys that work now              |                                        |

## The cards

Every card has a fixed place, so nothing moves when the numbers change, and the cards of a row end on one line. On a wide page **Activity** stands beside **Storage**, which runs down beside **Writing** and **Files**; then come **Recently Changed**, **Security and Access** and **Map Notes** in one row, and **AI Memory** beside **Services**. A narrower page has two columns, with **Activity** and **Services** across them, and a phone shows the cards one under another. The order is the same in every layout. The arrow in a card's corner opens the page the card sums up.

| Card                    | What it shows                                                                                                                                                                                                                                                                                                         | The arrow opens         |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| **Activity**            | A line chart of the note and memory revisions written each day of the last 30 days, one line for you and one for API keys and tokens, which is what your agents and scripts wrote                                                                                                                                     |                         |
| **Storage**             | A ring chart of what Manifold keeps: the notes, the memories, the uploaded files and the rest of its own tables; a bar for the disk that holds the uploads, where the system can tell, which turns to a warning from 80% and to an error from 92%; a line chart of the database and the uploads over the last 90 days | **Settings → Usage**    |
| **Writing**             | A grid of the last 18 weeks, a square a day, darker the more revisions were written that day                                                                                                                                                                                                                          |                         |
| **Files**               | A ring chart of the uploaded files by kind: images, PDF, audio and video, and text and other files                                                                                                                                                                                                                    | **Files**               |
| **Recently Changed**    | The notes, memories and files changed last, newest first, each with the icon of its module                                                                                                                                                                                                                            |                         |
| **Security and Access** | The API keys and note tokens that work now, a chart of failed sign ins each day of the last seven days, and what needs your attention                                                                                                                                                                                 | **Settings → Security** |
| **Map Notes**           | The pins, lines and polygons of notes outside the trash, drawn where they are, with a count of each. The newest 300 are drawn. The shapes stand on a plain grid, so no map tiles are loaded                                                                                                                           | **Map Notes**           |
| **AI Memory**           | The categories with the most memories as bars, and how many memories are pinned and how many prompts there are                                                                                                                                                                                                        | **AI Memory**           |
| **Services**            | Every service as a shortcut with its icon; a shortcut opens the service in a new tab                                                                                                                                                                                                                                  | **Services**            |

**Needs attention** in **Security and Access** lists, each as a link to the page that settles it:

- how many API keys end within 14 days;
- how many data sources failed their last connection test, as a number only, without their names.

When neither applies it says that nothing needs your attention.

The history keeps about one revision per five minutes of writing in the app, and one for every change through the API, MCP or a note token, so the revisions of a day show how much the notes changed rather than every save; [Notes](notes.md#history) explains the history. Days in the charts are days in UTC.

The storage history starts once two daily measurements exist, so a new installation shows a line from its second day. The measurements are kept for 400 days. The ring leaves out the database's own overhead, such as its indexes of coordinate systems, so the total in its middle is smaller than the size of the database in the [usage report](usage.md).

## Reading the charts

- Point at a day, a part of a ring or a square to see its number.
- With the keyboard, move to a chart with `Tab`, then use the `Left` and `Right` arrows to go from day to day, and `Home` and `End` for the first and the last day. In **Writing** the `Left` and `Right` arrows move by a week and `Up` and `Down` by a day. Screen readers read each day's numbers as you go.
- Every chart over days also has a table with every day and its numbers, which screen readers find under the chart's title. The rings and bars list each part with its amount beside them.
- The two lines of **Activity** differ in their stroke as well as their color, a solid line for you and a dotted one for API keys and tokens, and warnings carry an icon, so nothing is told by color alone.

[Usage report](usage.md) measures the data in full, and [Your account](account.md) explains sessions and the audit log.
