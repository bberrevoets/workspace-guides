# Example: a project with guides

A small made-up project, a sensor board, that shows what Workspace Guides is for. Open this folder in VS Code with the
extension installed and look at the **Guides** view in the Explorer.

| Guide | What it shows |
| --- | --- |
| [First power-up check](docs/guides/first-power-up.html) | Tick boxes, three fields for a reading with an automatic check, a drawing, a link to this file |
| [Enclosure assembly](docs/guides/enclosure-assembly.html) | A guide that is finished: every box ticked |
| [Calibration](docs/guides/calibration.html) | A guide nobody has started: it has no answers file yet |

The guides are ordinary HTML pages that keep their state in `localStorage`. They load a style sheet and a script from
their own folder (`guide.css`, `guide.js`); neither knows about the extension.

The ticks and readings are in the `.answers.json` file next to each guide. They are text, so they show in a diff and
can go into git with the rest of the project: that is how the two files here come with their answers already in them.

## The board

The sensor board takes 5 V from its USB socket. A regulator makes 3.3 V from that for the controller and the sensor.

| Test point | Carries | Used for |
| --- | --- | --- |
| TP1 | 5 V in | The check for a short, before the first power-up |
| TP2 | 3.3 V rail | The reading after power-up: 3.30 V ± 3 % |
| TP3 | Ground | The black lead of the meter, for every measurement |

The serial pins next to the controller carry the firmware loader and the start-up message, at 115200 baud.
