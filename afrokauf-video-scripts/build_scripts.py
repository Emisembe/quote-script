#!/usr/bin/env python3
"""AfroKauf video scripts: writes one .txt per script and scripts.html (for the Google Doc).

    python3 build_scripts.py
"""
import html, pathlib, re
HERE = pathlib.Path(__file__).resolve().parent

TEMPLATE = """HOOK – first 3 seconds. A question or a surprising fact.
[A question every shop owner feels?]

WHO I AM – one line.
Hi, I am Murdock Emisembe —
founder of AfroKauf Verbund.

THE PROBLEM – what hurts today. Short lines.
[What is hard?]
[Why is it hard?]

THE PROOF – one story or one number.
[A true story, or one fact with its source.]

THE ANSWER – what AfroKauf does.
[Your shop stays yours. But we … together.]

ONE STEP – only one thing to do.
[Send me a WhatsApp / reply with a number / forward this.]

CLOSE – one strong line.
[If you want to go far, go together.]"""

CHECK = ["The first 3 seconds make them curious (question or number).",
 "One thought per line. A blank line is a pause.",
 "Only one call to action at the end.",
 "Every number is true and you know its source.",
 "No promise you cannot keep yet (prices, money, dates).",
 "Under 90 seconds. Read it out loud once with a timer."]

S = [
('01','ThankYou','Thank you – we were 20','45 sec','Now – with the follow-up message',
 'You in your shop or at home. Show the live on a laptop for 2 seconds. End on your face.',
"""Hi, I am Murdock Emisembe —
founder of AfroKauf Verbund.

On Sunday, something happened.

20 shop owners and friends
came together — online —
between Christmas and New Year.

20 people.
For a first meeting.

That tells me one thing:
we are ready.

To everyone who came —
thank you.

To everyone who missed it —
the video is waiting for you.

And I have one question for all of you.

What would help your shop most?

Better prices?
More customers?
Something else?

Send me one word on WhatsApp.

I read every message.

This is only the beginning."""),
('02','Recruiting','We need you – join the team','60 sec','1–2 days after the thank-you video, with the recruiting message',
 'Walk through a shop, then stand still for the roles. Show each role as text on screen (1 to 6).',
"""Hi, I am Murdock Emisembe —
founder of AfroKauf Verbund.

I can't build this alone.

And I don't want to.

AfroKauf is a network of African shops —
and a network is people.

So today, I'm looking for you.

Someone who loves numbers —
and can talk to suppliers.

Someone who can film, design and post —
and talk to our members every day.

Someone who knows the shops in their town.

Someone who keeps the papers clean.

Someone who can help a shop owner
with an app.

Maybe you tried this before.

Maybe it was too hard alone.

Then you are exactly who I need.

We start part-time.
From home. In our own towns.

And we grow together.

Send me the number of your role —
and two sentences about you.

Let's build this together."""),
('03','Explainer','What is AfroKauf Verbund? (in one minute)','60 sec','Pin it: send it to every new contact',
 'Start on a full shelf. Use the launch deck slides or the brand posters as pictures between your lines.',
"""Hi, I am Murdock Emisembe —
founder of AfroKauf Verbund.

People ask me:
"Murdock, what is AfroKauf — really?"

Let me explain it in one minute.

You own an African shop.

You buy alone.
You pay what the supplier asks.
You do your own advertising —
if you find the time.

Now imagine 20 shops.
50.
100.

We put our orders together.
One big order —
not 100 small ones.

Big orders get better prices.

We share one brand.
One poster. One video.
One voice online.

And we share what we know.
What sells. Where. At what price.

But your shop stays yours.

Your name.
Your customers.
Your decisions.

That is AfroKauf Verbund.

Independent shops —
standing together.

Questions?
Send me a WhatsApp."""),
('04','StepByStep','How buying together works – step by step','60 sec','Week 2 – when you start the first group order',
 'Hold up one product (e.g. a bag of gari or a bottle of palm oil). Show the step number on screen for each step.',
"""Hi, I am Murdock Emisembe —
founder of AfroKauf Verbund.

Today: how buying together works.

Five steps.

Step one.
You tell us what you need.
Which products. How many.

Step two.
We collect the orders
from every member shop.

Step three.
We go to the supplier
with one big order.

Not one small shop asking.
Many shops — with one voice.

And we ask for a better price.

Step four.
The goods arrive.
Every shop gets its share.

Step five.
You pay less than alone.
And the difference stays in your shop.

We start small.
The first orders will be simple.

But every order
makes the next one better.

Want to be in the first order?

Reply YES on WhatsApp."""),
('05','MarketNumbers','Where is our market? (the numbers)','60 sec','Week 2 or 3 – good for LinkedIn and Facebook too',
 'Screen recording of the AfroKauf Market Map, or the exported map image. Zoom into Berlin when you say it.',
"""Hi, I am Murdock Emisembe —
founder of AfroKauf Verbund.

Let me show you something.

In Germany today, there are
712,899 African citizens.

That number is from Eurostat.

And it counts only people
with an African passport.

The real community is bigger.

Every year, they spend
about 2.3 billion euros
on food and personal care.

That is our estimate.

If one fifth of that
is spent in African shops —

this market can carry
about 1,800 small African shops.

Berlin alone —
about 119.

Now ask yourself:
how many are there today?

And how many are organised?

The market is there.

What is missing is
that we work together.

That is why AfroKauf Verbund exists.

Want to see your town on the map?

Send me a WhatsApp."""),
('06','FounderStory','Why I started AfroKauf (my story)','80 sec','Week 3 – people follow people',
 'Sit down, calm light. Optional: a photo from Kenya or from your studies for 2 seconds.',
"""Hi, I am Murdock Emisembe.

People ask me:
why are you doing this?

Let me tell you.

I was born in Kenya.

I studied finance
at the Co-operative University College of Kenya.

There, I founded a students' SACCO —
and I was its chairman.

A SACCO is simple.
Everyone puts in a little.
Together, it becomes a lot.

I never forgot that lesson.

Then I came to Germany.

I worked at Wayfair —
from the warehouse floor
up to quality checks.

I saw how big companies
buy, store and check —
at a huge scale.

Later, I did my master's
in Labour Policies
in Kassel and Berlin.

And all that time,
I looked at our shops.

Good people.
Good food.
Hard work.

But every shop alone.

So I asked myself:
what if we did it the SACCO way?

Everyone stays independent.
But together, we become strong.

That is AfroKauf Verbund.

I am not doing this for me.
I am doing this for us.

If you believe in it too —
send me a WhatsApp."""),
('07','Questions','Your questions – honest answers','60 sec','Week 4 – after you collected the first questions',
 'Show each question as text on screen, then answer into the camera. Use the questions people really asked you.',
"""Hi, I am Murdock Emisembe —
founder of AfroKauf Verbund.

You sent me questions.

Here are honest answers.

Question one:
"Do I lose my shop?"

No.
Your shop stays yours.
Your name. Your customers. Your decisions.

Question two:
"Do I have to buy everything with the group?"

[Your answer – e.g. "No. You choose what you order with us."]

Question three:
"What does it cost?"

[Your answer – say the member fee once it is decided.
Until then: "We decide it together with the first members."]

Question four:
"Who is behind this?"

Me — and a growing team
of people from our community.

And soon, maybe you.

Do you have a question I did not answer?

Send it to me.
I will answer it in the next video."""),
]

def words(t): return len(re.findall(r"[\w'’-]+", re.sub(r"\[.*?\]", "", t, flags=re.S)))

for n, key, title, length, when, show, body in S:
    for line in body.split('\n'):
        assert len(line.split()) <= 12, (n, line)
    (HERE / f"Murdock_VideoScript_{n}_{key}_English.txt").write_text(
        f"{title}\nLength: about {length}. When to post: {when}.\nWhat to show: {show}\n\n{body}\n", encoding='utf-8')
(HERE / "Murdock_VideoScript_00_Template_English.txt").write_text(TEMPLATE + "\n\nCHECK BEFORE YOU FILM\n- " + "\n- ".join(CHECK) + "\n", encoding='utf-8')

G = '#0E4D3A'
big = lambda t: ''.join('<p style="font-size:20pt;margin:0 0 4pt 0">%s</p>' % html.escape(l) if l.strip() else '<p style="margin:0 0 14pt 0">&nbsp;</p>' for l in t.split('\n'))
h = ['<html><head><meta charset="utf-8"></head><body style="font-family:Arial,sans-serif;font-size:11pt">',
 f'<h1 style="color:{G}">AfroKauf video scripts – template and 7 ready scripts</h1>',
 '<p>One script per video. Big text, so you can read it from your phone while you film. One line is one thought. A blank line is a short pause. The dash ( — ) is a small breath.</p>',
 f'<h2 style="color:{G}">The plan: which video when</h2>',
 '<table border="1" cellpadding="6" style="border-collapse:collapse;width:100%"><tr style="background:#F3E3C3"><th>#</th><th>Video</th><th>Length</th><th>When to post</th></tr>']
for n, key, title, length, when, show, body in S:
    h.append(f'<tr><td>{n}</td><td><b>{html.escape(title)}</b></td><td>{length} ({words(body)} words)</td><td>{html.escape(when)}</td></tr>')
h += ['</table>',
 '<p>Also in Drive: "Why we must organise" (video script v2) – the inspiring one. Post it any time.</p>',
 f'<h2 style="color:{G}">Filming tips for all videos</h2><ul>',
 '<li>Phone upright (9:16), at eye level. Light from a window in front of you.</li>',
 '<li>Look into the camera lens, not at the screen.</li>',
 '<li>Speak slower than you think. Smile at the start and at the end.</li>',
 '<li>Film each block on its own. You can cut the blocks together later.</li>',
 '<li>Add subtitles (CapCut does it automatically). Many people watch without sound.</li>',
 '<li>Use the AfroKauf colours and logo at the end (brand folder in Drive).</li></ul>',
 f'<h2 style="color:{G}">Template: write your own script</h2>',
 '<p>Use this for any new topic. Fill in the [brackets]. Keep the order.</p>',
 '<p style="font-size:13pt">' + html.escape(TEMPLATE).replace('\n', '<br>') + '</p>',
 '<p><b>Check before you film:</b></p><ul>' + ''.join(f'<li>{html.escape(c)}</li>' for c in CHECK) + '</ul>']
for n, key, title, length, when, show, body in S:
    h += [f'<hr><h2 style="color:{G}">{n} – {html.escape(title)}</h2>',
          f'<p><b>Length:</b> about {length}. <b>When:</b> {html.escape(when)}<br><b>What to show:</b> {html.escape(show)}</p>', big(body)]
h.append('<hr><p><b>Facts used:</b> 712,899 African citizens in Germany (Eurostat, 1 January 2025). 2.3 billion euros and about 1,800 shops (Berlin about 119) are AfroKauf estimates from the Market Map with its starting assumptions. If you change the numbers in the map, change them here too. Script 07: fill in the [brackets] with what you have decided.</p></body></html>')
s = ''.join(h)
s = ''.join(c if ord(c) < 128 else '&#x%X;' % ord(c) for c in s)
(HERE / 'scripts.html').write_text(s)
print('ok', [words(x[6]) for x in S])
