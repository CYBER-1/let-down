# Let Down

![A front lawn at night, full of giant inflatables. Some stand, some lie on their faces.](docs/lawn.jpg)

Everybody you promised something stands on your front lawn as a giant inflatable. Keep your word and they stay up. Let
them down and they go down.

It is an agent for Fly.io's 12 Days of Hack-mas. It lives on a [Fly.io Sprite](https://docs.fly.io/sprites/sprites-2/overview)
and reaches its model, Gary's mailbox and your Box folder through the Sprites connectors, so the machine holds none of your
keys.

## What happens on the lawn

You type what you said: "I told Dad I'd fix his printer by Sunday." Seven feet of Dad are sewn, plugged in, and go up.

- **Air is lost by waiting.** A promise with a day loses air until that day and falls on its face three days later. A
  promise without a day loses half its air every week.
- **I did something.** You tell Gary. He says what it's worth: done, big, small, or wind. "I'll get to it tomorrow" is
  wind. "Bought the roller, seven dollars" is two steps on the foot pump, and you step on it.
- **Write to them.** Gary drafts two or three plain sentences. You change them and send them yourself.
- **Let them down gently.** You can't do it after all. Gary writes an honest letter, you send it, then you pull the plug.
- **Kept.** The box is packed and goes on a shelf in the garage, with a photo of the figure on it. Turn it around to read how it went.

Neighbors who open `/neighbors` see who stands on your lawn, not what they're owed.

## Gary

Gary lives next door. He is 61 and retired from the gas company. He is also the agent.

Every morning at seven an automation wakes the Sprite and Gary walks along your lawn with a clipboard. He opens the
letters you have shown him since his last walk and looks for three things:

| He finds | He does |
|---|---|
| a promise ("Of course I'll water your plants") | puts a new inflatable up |
| something you did ("Here are the slides, all 22 of them") | gives that person air, or packs the box |
| an excuse ("we should really catch up") | says what he thinks of it |

Then he drafts the next letter for whoever is lowest on air, and goes home. What he did is on the clipboard when you get up.

Gary is a language model, so he isn't simply believed. Whoever he hangs up needs a sentence from your letter, word for
word, and the server looks for that sentence in the letter before anything moves. A letter he drafts may not name a day
or an hour that nobody mentioned; if it does, he has to write it again. If the model is down or talks nonsense, a set of
plain rules does the same work, with fewer jokes.

He sees a letter because you put him on Bcc when you promised somebody something, or because you wrote to him yourself. He
has an address of his own for that, so your mailbox stays yours.

**He can't** send anything (letters leave from your own mail program), read what other people write to you (he opens only
what comes from your address, and what others wrote further down is cut off before he sees it), or lose your keys (he has
none).

## Connectors

| Connector | What for | Without it |
|---|---|---|
| Google Gemini, Claude or OpenRouter | Gary's head. `LETDOWN_MODEL` picks another model than the ones in `server/brain.js` | Gary works by rules |
| AgentMail | Gary's own mailbox: the letters you put him on Bcc for | you type your promises yourself |
| Box | the garage: each kept promise gets a printed box label in a folder called "The Garage" | the garage is on the page only |

All calls go to `http://sprite.internal/v1/gateway/…`, which adds the credentials outside the machine.

It can all be free: a [Gemini key](https://aistudio.google.com/apikey) needs no card, and neither does AgentMail's free
plan. Google may use what it is sent on the free plan, so don't tell Gary secrets there. Each free model has a small
allowance; when one has had enough, the next one steps in, and after the last one Gary works by rules until there is
more.

## Put it on your own Sprite

You need [flyctl](https://docs.fly.io/flyctl/install/) 0.5.34 or newer and Node 20.

```sh
fly auth login
bin/setup.sh personal lawn America/Los_Angeles Robin   # organization, name, time zone, your first name
```

The script makes the Sprite, copies the lawn, starts the page, and sets Gary's alarm clock. At the end it prints your
gate: open that address once and your browser is let in. Everybody else gets a sample lawn of their own to play with.
Then connect a model in the Fly.io dashboard, under Connectors. Gary's clipboard on your own lawn shows how to
give him a mailbox.

To try it on your own computer, without Fly.io:

```sh
npm start                                        # http://localhost:8080, Gary works by rules
LETDOWN_LLM=http://127.0.0.1:8081/v1 npm start   # with a model of yours that speaks the OpenAI format
```

Your promises are in one file, `data/book.jsonl`, which only ever grows. Visitors together may ask the model 1,500 times
a day, each one 60 times (`LETDOWN_DAY`, `LETDOWN_EACH`).

## How the figures work

They are cloth and air, moved by your own computer. A person is sewn from flat pieces into a skin of 6,140 points, held
by 18,449 threads. A blower adds air, seams leak it, and the pressure inside pushes every point outward. With too little
of it knees give, then the back, and gravity does the rest. The solver is C, compiled to 9 KB of WebAssembly
(`soft/soft.c`), and runs beside the page in workers. The nylon, its folds and the glow inside are drawn with WebGL 2.

The house was drawn once with Blender by `house/house.py`, with its lights kept apart, which is why they can blink and go
out. Gary was drawn the same way (`house/gary.py`).

No game engine, no framework, no packages: 1.6 MB for the whole page.

## Tests

```sh
npm test
```

32 tests with a pretend gateway, a pretend mailbox and a pretend Box: how air is lost, what days people mean, quotes
that aren't in the letter, letters with invented dates, a model that talks nonsense, a visitor who asks for somebody
else's lawn.

## Honest limits

- Gary's judgment is a small model's judgment. "Something's wrong here" on every box lets you correct him.
- The people and letters of the sample lawn are made up, and the page says so.
- Gary’s mailbox has been tried for real: on December 29 a letter reached him on Bcc after three seconds, and he hung up
  both promises in it. Box has only been tried with the pretend one of the tests.
- A lawn holds fourteen people. If you have promised more than that, take somebody down gently first.

Made with Claude Code. Fonts and other sources are in [SOURCES.md](SOURCES.md). MIT License.
