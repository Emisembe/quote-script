"""Titles for the EFIC 2-minute detailed video (same look as the advert)."""
from ovl_base import *

def item(name, text):
    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    spaced(d, (132, 812 + 66 + 22), text, font(SEMI, 38), GOLD + (255,), spacing=1)
    img.save(os.path.join(D, name))

lower_third('lt_name.png', 'EFIC CONSULTANCY LTD', 'Quality  \u00b7  Logistics  \u00b7  Business Process Optimisation', 62)
lower_third('tag_q.png', 'QUALITY', None, 76)
lower_third('tag_l.png', 'LOGISTICS', None, 76)
lower_third('tag_b.png', 'BUSINESS PROCESSES', None, 76)
lower_third('t_q.png', 'QUALITY MANAGEMENT', None)
lower_third('t_l.png', 'LOGISTICS', None)
lower_third('t_b.png', 'BUSINESS PROCESS OPTIMISATION', None)
for n, t in [('i_iso', 'ISO Compliance'), ('i_cert', 'Certification'),
             ('i_audit', 'Supplier Audits'), ('i_risk', 'Risk Management'),
             ('i_chain', 'Supply Chain Optimisation'), ('i_trade', 'Trade Facilitation'),
             ('i_pm', 'Project Management'), ('i_map', 'Process Mapping')]:
    item(n + '.png', t)
lower_third('lt_book.png', 'BOOK ONLINE. TRACK LIVE.', 'Appointments and order tracking at eficc.blogspot.com')
steps()
end_card()
print('ok')
