# Sources

**Program, drawings, sounds, words.** Written with Claude Code in December 2026 for Fly.io's 12 Days of Hack-mas. No
picture, sound or figure was taken from elsewhere or made by an image or sound generator. The page's sounds are computed
while you listen (`site/sound.js`).

**The house and Gary's portrait** are models built by the programs in `house/` and drawn with
[Blender](https://www.blender.org) 5.3.

**The tune** is "Deck the Halls", from the old Welsh tune "Nos Galan". It is in the public domain.

**Fonts**, all under the SIL Open Font License:

- Bagel Fat One, JAMO
- Barlow Condensed and Barlow Semi Condensed, Jeremy Tribby
- Gochi Hand, Huerta Tipográfica

**The film** also uses recordings of real instruments from
[VS Chamber Orchestra: Community Edition](https://github.com/sgossner/VSCO-2-CE) and
[VCSL](https://github.com/sgossner/VCSL) by Versilian Studios, both CC0, and a computer voice for Gary,
[Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0). A listening model,
[Audiobox Aesthetics](https://github.com/facebookresearch/audiobox-aesthetics) (Meta, CC BY 4.0), rated drafts of voice
and music.

**The model** Gary uses depends on the connector. On the lawn of the contest it is Google's Gemini on its free plan: 3.8
Flash on his morning walks and 3.5 Flash-Lite at the fence, with other small models of the same family when one of them
has had enough. Offline he was tried out with [gpt-oss-20b](https://huggingface.co/openai/gpt-oss-20b) by OpenAI (Apache
2.0). No model is connected in the film: what Gary says there are the lines he knows by heart (`server/lines.js`), which
he also uses on the page when no model answers.
