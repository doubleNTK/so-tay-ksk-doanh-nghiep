#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Dựng index.html của Sổ tay khám sức khỏe doanh nghiệp từ data/goi-kham.json.

Chỉ dùng thư viện chuẩn của Python 3 (không cần cài thêm gì).
Cách dùng:  python3 tools/build.py

Mọi nội dung chuyên môn (tên gói, hạng mục, giá, số hạng mục) nằm trong
data/goi-kham.json và được in ra NGUYÊN VĂN. Tệp này chỉ quyết định cách trình bày.
"""
import hashlib
import html
import json
import os
from collections import OrderedDict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ---------------------------------------------------------------- Cấu hình chung
SITE_URL = 'https://doublentk.github.io/so-tay-ksk-doanh-nghiep/'   # đổi khi chuyển tên miền
CLINIC = 'Phòng khám Đa khoa Hoàng Gia'
UNIT = 'Trung tâm Y khoa Chuyên sâu Hoàng Gia'
FULL_NAME = CLINIC + ' – ' + UNIT
HOTLINE = '1800 1066'
TEL = 'tel:18001066'
LICENSE_NO = '10749/HCM-GPHĐ'
ADDRESS_STREET = 'N4–N8 Trường Sơn, P. Hòa Hưng'
ADDRESS_CITY = 'TP. Hồ Chí Minh'
WEBSITE_LABEL, WEBSITE_URL = 'ykhoahoanggia.com', 'https://ykhoahoanggia.com'
EMAIL = 'cskh@ykhoahoanggia.com'

TITLE = 'Sổ tay khám sức khỏe doanh nghiệp – ' + CLINIC
DESCRIPTION = ('Sổ tay khám sức khỏe doanh nghiệp của Phòng khám Đa khoa Hoàng Gia: bốn gói khám theo cấp nhân sự, '
               'danh mục chi tiết và giá trọn gói. Hotline 1800 1066.')
TAGLINE = 'Sổ tay dịch vụ dành cho doanh nghiệp'
# Ghi chú về ảnh. Khi đã thay bằng ảnh chụp thực tế của phòng khám, đặt IMAGE_NOTE = '' để bỏ ghi chú này.
IMAGE_NOTE = 'Hình ảnh trong sổ tay là ảnh minh họa.'
LEAD = 'Bốn gói khám sức khỏe theo từng cấp nhân sự của Phòng khám Đa khoa Hoàng Gia.'

# Ghi chú nguyên văn từ sổ tay gốc
NOTE_PRICE = 'Theo điều kiện báo giá, giá gói giữ nguyên khi bỏ bớt hạng mục.'
NOTE_PRICE_POLYP = 'Giá giữ nguyên khi bỏ bớt hạng mục (theo điều kiện báo giá); đã gồm 2.000.000 đ cắt polyp nếu có.'
NOTE_POLYP = '* Cắt polyp chỉ làm khi phát hiện polyp; giá gói đã gồm 2.000.000 đ cho hạng mục này.'
LEGEND_YES = 'Có trong gói'
LEGEND_NO = 'Không áp dụng'

# Bảng so sánh 4 gói: hai cách ghi dưới đây là CÙNG MỘT xét nghiệm nên được gộp thành một dòng,
# hiển thị theo tên ở gói đầu tiên có hạng mục đó. Danh mục riêng của từng gói vẫn in nguyên văn.
SAME_ITEM = {'PSA Total': 'Sàng lọc ung thư tiền liệt tuyến: PSA Total'}

# Vị trí tiêu điểm của ảnh trong 4 ô của hình chong chóng ở trang bìa (object-position)
PINWHEEL_FOCUS = ['62% 38%', '57% 40%', '58% 34%', '72% 42%']

CHAPTERS = [  # (id, tên, số chương)
    ('tong-quan', 'Tổng quan', 1),
    ('cac-goi-kham', 'Các gói khám', 2),
    ('danh-muc-kham', 'Danh mục khám', 3),
    ('quy-trinh', 'Quy trình', 4),
    ('lien-he', 'Liên hệ', 5),
]


# ---------------------------------------------------------------- Tiện ích
def e(s):
    return html.escape(str(s), quote=True)


def nb(s):
    """Giữ số tiền và đơn vị trên cùng một dòng (2.000.000 đ)."""
    return e(s).replace(' đ', '&nbsp;đ')


def money(n):
    return '{:,}'.format(int(n)).replace(',', '.') + '&nbsp;đ'


def ico(name, cls=''):
    return '<svg class="icon%s" aria-hidden="true" focusable="false"><use href="#i-%s"/></svg>' % (' ' + cls if cls else '', name)


def tier(n, cls=''):
    return '<span class="tier tier--%d%s" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' % (n, ' ' + cls if cls else '')


def picture(base, alt, sizes, lazy=True, high=False, cls=''):
    attrs = 'loading="lazy" ' if lazy else ''
    attrs += 'fetchpriority="high" ' if high else ''
    return (
        '<picture%s>'
        '<source type="image/avif" srcset="assets/img/%s-480.avif 480w, assets/img/%s-768.avif 768w" sizes="%s">'
        '<source type="image/webp" srcset="assets/img/%s-480.webp 480w, assets/img/%s-768.webp 768w" sizes="%s">'
        '<img src="assets/img/%s-768.jpg" srcset="assets/img/%s-480.jpg 480w, assets/img/%s-768.jpg 768w" sizes="%s" '
        'width="768" height="512" alt="%s" %sdecoding="async">'
        '</picture>'
    ) % (' class="%s"' % cls if cls else '', base, base, sizes, base, base, sizes, base, base, base, sizes, e(alt), attrs)


def logo(size, cls='', alt=''):
    f = 'logo-96' if size <= 48 else 'logo'
    return ('<picture><source type="image/webp" srcset="assets/img/%s.webp">'
            '<img%s src="assets/img/%s.png" width="%d" height="%d" alt="%s" decoding="async"></picture>'
            % (f, ' class="%s"' % cls if cls else '', f, size, size, e(alt)))


def mark(flag, no_text=LEGEND_NO):
    """Ô của bảng: dấu vẽ bằng CSS (td::before), chữ trong <span> dành cho trình đọc màn hình."""
    if flag is True:
        return '<td class="y"><span>%s</span></td>' % LEGEND_YES
    if flag == '*':
        return '<td class="c"><span>Có điều kiện</span></td>'
    return '<td class="n"><span>%s</span></td>' % no_text


def applies(flags, subjects):
    """Dòng chú thích cho hạng mục chỉ áp dụng với một số đối tượng."""
    if len(set(map(str, flags))) == 1:
        return ''
    return 'Áp dụng: ' + ', '.join(s for s, f in zip(subjects, flags) if f)


def has_polyp(pkg):
    return any('*' in s['flags'] for s in pkg['services'])


def groups_of(pkg):
    out = OrderedDict()
    for s in pkg['services']:
        out.setdefault(s['group'], []).append(s)
    return out


# ---------------------------------------------------------------- Các khối giao diện
def sprite(icons):
    return ('<!-- Biểu tượng: Lucide (lucide.dev), giấy phép ISC – xem tools/LUCIDE-LICENSE.txt -->\n'
            '<svg xmlns="http://www.w3.org/2000/svg" class="sprite" aria-hidden="true" focusable="false">'
            + ''.join('<symbol id="i-%s" viewBox="0 0 24 24">%s</symbol>' % (k, v) for k, v in icons.items())
            + '</svg>')


def header():
    nav = ''.join('<a href="#%s" data-spy="%s">%s</a>' % (cid, cid, e(name)) for cid, name, _ in CHAPTERS)
    return '''
<header class="top" id="dau-trang">
  <div class="top__in">
    <a class="brand" href="#trang-bia">
      {logo}
      <span class="brand__text"><span class="brand__name">{brand}</span><span class="brand__unit">{unit}</span></span>
    </a>
    <nav class="nav" aria-label="Các chương của sổ tay">{nav}</nav>
    <div class="top__tools">
      <button class="iconbtn musicbtn" type="button" data-music aria-pressed="false" aria-label="Nhạc nền" title="Nhạc nền">{i_music}<span class="musicbtn__dot" aria-hidden="true"></span></button>
      <a class="callbtn" href="{tel}" aria-label="Gọi hotline {hotline}">{i_phone}<span>{hotline}</span></a>
      <button class="tocbtn" type="button" data-open-toc aria-label="Mục lục" aria-haspopup="dialog" aria-controls="muc-luc" aria-expanded="false">{i_toc}<span>Mục lục</span></button>
    </div>
  </div>
  <div class="progress" aria-hidden="true"><i id="tien-do"></i></div>
</header>'''.format(brand=e(CLINIC).replace(' khoa', '&nbsp;khoa').replace(' Gia', '&nbsp;Gia'),
                    unit=e(UNIT), nav=nav, tel=TEL, hotline=HOTLINE,
                    logo=logo(40, 'brand__logo'), i_music=ico('music'), i_phone=ico('phone'), i_toc=ico('table-of-contents'))


def cover(pkgs):
    tiles = ''
    for i, p in enumerate(pkgs):
        tiles += '<div class="pw pw--%d" style="--pos:%s">%s</div>' % (
            i + 1, PINWHEEL_FOCUS[i],
            picture(p['photo'], p['photoAlt'] + (' (ảnh minh họa)' if IMAGE_NOTE else ''),
                    '(min-width: 900px) 330px, 52vw' if i % 2 == 0 else '(min-width: 900px) 500px, 80vw',
                    lazy=False, high=(i == 0)))
    index = ''
    for i, p in enumerate(pkgs):
        index += ('<li><a class="idx" href="#goi-%s">%s<span class="idx__name">%s</span>'
                  '<span class="idx__focus">%s</span>%s</a></li>') % (
            p['slug'], tier(i + 1, 'tier--on-dark'), e(p['title']), e(p['focus']), ico('chevron-right', 'idx__go'))
    return '''
<section class="cover" id="trang-bia" aria-labelledby="tieu-de" data-section>
  <div class="wrap cover__grid">
    <div class="cover__text">
      <p class="cover__unit">{unit}</p>
      <h1 class="cover__title" id="tieu-de"><span>Sổ tay</span> <span>khám sức khỏe</span> <span>doanh nghiệp</span></h1>
      <p class="cover__lead">{lead}</p>
      <div class="cover__cta">
        <a class="btn btn--caps btn--light" href="#cac-goi-kham">Khám phá các gói khám</a>
        <a class="btn btn--caps btn--ghost" href="#lien-he">Liên hệ tư vấn</a>
      </div>
    </div>
    <div class="cover__art">
      <div class="pinwheel">
        {tiles}
        <div class="pw-logo">{logo}</div>
      </div>
    </div>
    <button class="musiclink" type="button" data-music aria-pressed="false">{i_music}<span>Nhạc nền</span><span class="musiclink__state" data-music-state aria-hidden="true">Đang tắt</span></button>
  </div>
  <nav class="wrap cover__index" aria-label="Bốn gói khám trong sổ tay">
    <ol>{index}</ol>
  </nav>
</section>'''.format(unit=e(UNIT), lead=e(LEAD), tiles=tiles, index=index, i_music=ico('music'),
                     logo=logo(238, alt='Logo ' + CLINIC))


def chapter_head(no, hid, title, lead='', dark=False):
    return ('<header class="chapter__head reveal"><p class="chapter__no%s">Chương %d</p>'
            '<h2 id="%s">%s</h2>%s</header>') % (
        ' chapter__no--dark' if dark else '', no, hid, e(title), '<p class="chapter__lead">%s</p>' % lead if lead else '')


def overview(pkgs, subjects):
    names = [p['title'] for p in pkgs]
    list_and = ', '.join(names[:-1]) + ' và ' + names[-1]
    subj_and = ', '.join(subjects[:-1]) + ' và ' + subjects[-1]
    facts = [
        ('layers', 'Bốn gói theo cấp nhân sự', e(list_and) + '.', ''),
        ('users', 'Ba nhóm đối tượng', e(subj_and) + '. Mỗi nhóm có danh mục và giá riêng.', ''),
        ('stethoscope', e(pkgs[0]['highlights'][0][0]), e(pkgs[0]['highlights'][0][1]), 'Có trong cả bốn gói'),
        ('flask-conical', e(pkgs[0]['highlights'][1][0]), e(pkgs[0]['highlights'][1][1]), 'Có trong cả bốn gói'),
        ('scan-line', 'Kỹ thuật theo từng gói', 'X-quang, siêu âm, điện tâm đồ, nội soi không đau, CT 128 dãy, MRI toàn thân. Tùy theo gói.', ''),
        ('receipt-text', 'Giá trọn gói / người', nb(NOTE_PRICE), ''),
    ]
    items = ''
    for i, (icon, t, d, tag) in enumerate(facts):
        items += ('<li class="fact reveal" style="--d:%dms"><span class="fact__ico">%s</span><h3>%s</h3><p>%s</p>%s</li>'
                  % (i % 3 * 70, ico(icon), t, d, '<span class="chip">%s</span>' % tag if tag else ''))
    lead = ('Sổ tay giới thiệu bốn gói khám sức khỏe theo từng cấp nhân sự của %s, kèm danh mục khám chi tiết '
            'và giá trọn gói cho ba nhóm đối tượng: %s.') % (e(CLINIC), e(', '.join(subjects)))
    return '''
<section class="chapter" id="tong-quan" aria-labelledby="h-tong-quan" data-section>
  <div class="wrap overview">
    {head}
    <ul class="facts">{items}</ul>
  </div>
</section>'''.format(head=chapter_head(1, 'h-tong-quan', 'Tổng quan', lead), items=items)


def price_rows(pkg, subjects):
    rows = ''
    for i, s in enumerate(subjects):
        rows += ('<div class="row" data-s="%d"><dt>%s</dt><dd class="count">%d hạng mục</dd><dd class="amt">%s</dd></div>'
                 % (i, e(s), pkg['counts'][i], money(pkg['prices'][i])))
    return rows


def packages(pkgs, subjects):
    cards = ''
    for i, p in enumerate(pkgs):
        hl = ''.join('<li><b>%s</b><span>%s</span></li>' % (e(t), e(d)) for t, d in p['highlights'])
        note = NOTE_PRICE_POLYP if has_polyp(p) else NOTE_PRICE
        cards += '''
      <article class="pkg pkg--t{n} reveal" id="goi-{slug}" aria-labelledby="t-{slug}" style="--d:{delay}ms">
        <div class="pkg__photo">{photo}</div>
        <div class="pkg__head">
          <p class="pkg__tag">{tier}Gói khám doanh nghiệp</p>
          <h3 id="t-{slug}">{title}</h3>
          <p class="pkg__focus">{focus}</p>
        </div>
        <div class="pkg__hl">
          <h4>Hạng mục nổi bật</h4>
          <ul>{hl}</ul>
        </div>
        <div class="pkg__price">
          <h4>Giá trọn gói / người</h4>
          <dl class="prices">{rows}</dl>
          <p class="pkg__note">{note}</p>
        </div>
        <div class="pkg__cta">
          <a class="btn btn--line btn--block" href="#danh-muc-{slug}" data-tab="{slug}">Xem danh mục khám<span class="sr-only"> gói {title}</span></a>
        </div>
      </article>'''.format(n=i + 1, slug=p['slug'], delay=i * 70, title=e(p['title']), focus=e(p['focus']), hl=hl,
                           tier=tier(i + 1), rows=price_rows(p, subjects), note=nb(note),
                           photo=picture(p['photo'], ('Ảnh minh họa gói ' if IMAGE_NOTE else 'Ảnh gói ') + p['title'],
                                         '(min-width: 1280px) 290px, (min-width: 640px) 46vw, 92vw'))

    # Bảng giá
    head = ''.join('<th scope="col">%s</th>' % e(s) for s in subjects)
    body = ''
    for i, p in enumerate(pkgs):
        cells = ''.join('<td><b>%s</b><small>%d hạng mục</small></td>' % (money(p['prices'][j]), p['counts'][j])
                        for j in range(len(subjects)))
        body += ('<tr><th scope="row"><a href="#goi-%s">%s<span class="ptable__name">%s</span></a>'
                 '<small>%s</small></th>%s</tr>') % (p['slug'], tier(i + 1), e(p['title']), e(p['focus']), cells)
    plain = [p['title'] for p in pkgs if not has_polyp(p)]
    polyp = [p['title'] for p in pkgs if has_polyp(p)]
    notes = ''
    if plain:
        notes += '<li><b>Gói %s:</b> %s</li>' % (e(', '.join(plain)), nb(NOTE_PRICE))
    if polyp:
        notes += '<li><b>Gói %s:</b> %s</li>' % (e(', '.join(polyp)), nb(NOTE_PRICE_POLYP))

    lead = 'Giá trọn gói tính trên một người, theo ba nhóm đối tượng: %s.' % e(', '.join(subjects))
    return '''
<section class="chapter chapter--paper" id="cac-goi-kham" aria-labelledby="h-cac-goi-kham" data-section>
  <div class="wrap">
    {head}
    <div class="pkgs">{cards}
    </div>
    {imgnote}

    <div class="pricebox reveal" id="bang-gia">
      <div class="pricebox__head">
        <h3>Bảng giá trọn gói / người</h3>
        {seg}
      </div>
      <div class="tablewrap">
        <table class="ptable subj">
          <caption class="sr-only">Giá trọn gói trên một người và số hạng mục của bốn gói khám theo từng đối tượng</caption>
          <thead><tr><th scope="col">Gói khám</th>{thead}</tr></thead>
          <tbody>{body}</tbody>
        </table>
      </div>
      <ul class="notes">{notes}</ul>
    </div>
  </div>
</section>'''.format(head=chapter_head(2, 'h-cac-goi-kham', 'Các gói khám', lead), cards=cards, thead=head, body=body,
                     notes=notes, seg=segmented('dt-gia', subjects),
                     imgnote='<p class="imgnote">%s</p>' % e(IMAGE_NOTE) if IMAGE_NOTE else '')


def segmented(name, subjects):
    opts = ''.join('<label><input type="radio" name="%s" value="%d"%s><span>%s</span></label>'
                   % (name, i, ' checked' if i == 0 else '', e(s)) for i, s in enumerate(subjects))
    return '<fieldset class="seg"><legend class="sr-only">Chọn đối tượng</legend>%s</fieldset>' % opts


def catalog_table(pkg, subjects):
    thead = '<th scope="col">Hạng mục</th>' + ''.join('<th scope="col">%s</th>' % e(s) for s in subjects)
    bodies = ''
    for g, rows in groups_of(pkg).items():
        any_diff = False
        trs = ''
        for s in rows:
            who = applies(s['flags'], subjects)
            any_diff = any_diff or bool(who)
            trs += '<tr%s><th scope="row">%s%s</th>%s</tr>' % (
                ' class="diff"' if who else '', e(s['item']),
                '<span class="who">%s</span>' % e(who) if who else '',
                ''.join(mark(f) for f in s['flags']))
        bodies += '<tbody%s><tr class="grp"><th colspan="%d" scope="colgroup">%s</th></tr>%s</tbody>' % (
            ' class="has-diff"' if any_diff else '', len(subjects) + 1, e(g), trs)
    return ('<table class="cat subj"><caption class="sr-only">Danh mục khám chi tiết – Gói %s</caption>'
            '<thead><tr>%s</tr></thead>%s</table>') % (e(pkg['title']), thead, bodies)


def compare_table(pkgs, subjects):
    rows = OrderedDict()
    for pi, p in enumerate(pkgs):
        for s in p['services']:
            key = SAME_ITEM.get(s['item'], s['item'])
            r = rows.setdefault(key, {'flags': s['flags'], 'in': {}, 'first': pi})
            assert r['flags'] == s['flags'], 'Cờ đối tượng khác nhau giữa các gói: ' + key
            r['in'][pi] = '*' if '*' in s['flags'] else True
    thead = '<th scope="col">Hạng mục</th>' + ''.join(
        '<th scope="col"><span class="cmp__n" aria-hidden="true">%d</span><span class="cmp__name">%s</span></th>'
        % (i + 1, e(p['title'])) for i, p in enumerate(pkgs))
    bodies = ''
    for pi, p in enumerate(pkgs):
        label = ('Gói %s' if pi == 0 else 'Thêm ở gói %s') % p['title']
        trs = ''
        for key, r in rows.items():
            if r['first'] != pi:
                continue
            who = applies(r['flags'], subjects)
            cells = ''.join(mark(r['in'].get(j, False), 'Không có trong gói') for j in range(len(pkgs)))
            trs += '<tr><th scope="row">%s%s</th>%s</tr>' % (e(key), '<span class="who">%s</span>' % e(who) if who else '', cells)
        bodies += '<tbody><tr class="grp"><th colspan="%d" scope="colgroup">%s</th></tr>%s</tbody>' % (len(pkgs) + 1, e(label), trs)
    key_list = ''.join('<li><b>%d</b>%s</li>' % (i + 1, e(p['title'])) for i, p in enumerate(pkgs))
    return len(rows), key_list, ('<table class="cat cmp"><caption class="sr-only">So sánh hạng mục giữa bốn gói khám</caption>'
                                 '<thead><tr>%s</tr></thead>%s</table>') % (thead, bodies)


def catalog(pkgs, subjects):
    tabs = ''
    panels = ''
    for i, p in enumerate(pkgs):
        on = i == 0
        tabs += ('<button class="tab" type="button" role="tab" id="tab-%s" aria-controls="danh-muc-%s" aria-selected="%s"'
                 ' tabindex="%d" data-view="pkg">%s</button>') % (p['slug'], p['slug'], 'true' if on else 'false', 0 if on else -1, e(p['title']))
        polyp = has_polyp(p)
        panels += '''
    <div class="panel{active}" role="tabpanel" id="danh-muc-{slug}" aria-labelledby="tab-{slug}" tabindex="0">
      <aside class="panel__side">
        <div class="sidecard">
          <div class="sidecard__info">
            <div class="sidecard__top">
              <div class="sidecard__thumb">{thumb}</div>
              <div>
                {tier}
                <h3>Gói {title}</h3>
              </div>
            </div>
            <p class="sidecard__focus">{focus}</p>
          </div>
          <div class="sidecard__price">
            <h4>Giá trọn gói / người</h4>
            <dl class="prices">{rows}</dl>
            <p class="pkg__note">{note}</p>
          </div>
        </div>
        <div class="legendbox">
          <ul class="legend">
            <li class="y"><i class="mk" aria-hidden="true"></i>{yes}</li>
            <li class="n"><i class="mk" aria-hidden="true"></i>{no}</li>
          </ul>
          {polyp}
        </div>
      </aside>
      <div class="panel__main">
        <h4 class="panel__title">Danh mục khám chi tiết</h4>
        <div class="tablewrap">{table}</div>
      </div>
    </div>'''.format(active=' is-active' if on else '', slug=p['slug'], title=e(p['title']), focus=e(p['focus']),
                     tier=tier(i + 1), rows=price_rows(p, subjects), note=nb(NOTE_PRICE_POLYP if polyp else NOTE_PRICE),
                     yes=LEGEND_YES, no=LEGEND_NO, table=catalog_table(p, subjects),
                     polyp='<p class="starnote">%s</p>' % nb(NOTE_POLYP) if polyp else '',
                     thumb=picture(p['photo'], '', '120px'))

    n_rows, key_list, cmp_table = compare_table(pkgs, subjects)
    tabs += ('<button class="tab tab--cmp" type="button" role="tab" id="tab-so-sanh" aria-controls="danh-muc-so-sanh"'
             ' aria-selected="false" tabindex="-1" data-view="cmp">%sSo sánh 4 gói</button>') % ico('scale')
    panels += '''
    <div class="panel panel--cmp" role="tabpanel" id="danh-muc-so-sanh" aria-labelledby="tab-so-sanh" tabindex="0">
      <div class="cmp__intro">
        <h3>So sánh hạng mục giữa bốn gói</h3>
        <p>Các hạng mục xếp theo gói đầu tiên có hạng mục đó. Dòng có ghi “Áp dụng” chỉ dành cho những đối tượng được nêu.</p>
        <ul class="legend">
          <li class="y"><i class="mk" aria-hidden="true"></i>{yes}</li>
          <li class="n"><i class="mk" aria-hidden="true"></i>Không có trong gói</li>
          <li class="c"><i class="mk" aria-hidden="true"></i>Cắt polyp chỉ làm khi phát hiện polyp</li>
        </ul>
        <ol class="cmp__key" aria-hidden="true">{key}</ol>
      </div>
      <div class="tablewrap">{table}</div>
    </div>'''.format(yes=LEGEND_YES, key=key_list, table=cmp_table)

    lead = 'Chọn gói để xem danh mục khám chi tiết theo từng đối tượng, hoặc mở bảng so sánh bốn gói.'
    return '''
<section class="chapter" id="danh-muc-kham" aria-labelledby="h-danh-muc-kham" data-section data-view="pkg">
  <div class="wrap">
    {head}
    <div class="tabs" role="tablist" aria-label="Chọn gói khám" id="chon-goi">{tabs}</div>
    <div class="catbar">{seg}</div>
    <div class="catopts">
      <label class="switch"><input type="checkbox" data-diff-only><span class="switch__ui" aria-hidden="true"></span><span>Chỉ xem hạng mục khác nhau giữa các đối tượng</span></label>
    </div>{panels}
  </div>
</section>'''.format(head=chapter_head(3, 'h-danh-muc-kham', 'Danh mục khám', lead), tabs=tabs, panels=panels,
                     seg=segmented('dt-danh-muc', subjects))


def process(pkgs, subjects):
    names = ', '.join(p['title'] for p in pkgs)
    steps = [
        ('layers', 'Chọn gói theo cấp nhân sự', 'Bốn gói: %s.' % e(names),
         '<a class="textlink" href="#cac-goi-kham">Xem các gói khám</a>'),
        ('list-checks', 'Đối chiếu danh mục khám',
         'Danh mục chi tiết của từng gói theo ba nhóm đối tượng: %s.' % e(', '.join(subjects)),
         '<a class="textlink" href="#danh-muc-kham">Xem danh mục khám</a>'),
        ('receipt-text', 'Xem giá trọn gói / người', nb(NOTE_PRICE),
         '<a class="textlink" href="#bang-gia">Xem bảng giá</a>'),
        ('phone', 'Liên hệ tư vấn', 'Tổng đài tư vấn %s.' % HOTLINE,
         '<a class="textlink" href="%s">Gọi %s</a>' % (TEL, HOTLINE)),
    ]
    items = ''
    for i, (icon, t, d, link) in enumerate(steps):
        items += ('<li class="step reveal" style="--d:%dms"><span class="step__no" aria-hidden="true">%d</span>'
                  '<h3><span class="sr-only">Bước %d: </span>%s</h3><p>%s</p>%s</li>') % (i * 90, i + 1, i + 1, e(t), d, link)
    lead = 'Bốn bước tìm hiểu và chọn gói khám trong sổ tay này.'
    return '''
<section class="chapter chapter--mint" id="quy-trinh" aria-labelledby="h-quy-trinh" data-section>
  <div class="wrap">
    {head}
    <ol class="steps">{items}</ol>
  </div>
</section>'''.format(head=chapter_head(4, 'h-quy-trinh', 'Quy trình chọn gói khám', lead), items=items)


def contact():
    return '''
<section class="back" id="lien-he" aria-labelledby="h-lien-he" data-section>
  <div class="wrap back__grid">
    <div class="back__main reveal">
      <p class="chapter__no chapter__no--dark">Chương 5: Liên hệ</p>
      <h2 id="h-lien-he">Tư vấn gói khám doanh nghiệp</h2>
      <p class="back__label">Tổng đài tư vấn</p>
      <a class="hotline" href="{tel}">{hotline}</a>
      <div class="back__cta">
        <a class="btn btn--caps btn--light" href="{tel}">{i_phone}Gọi {hotline}</a>
        <a class="btn btn--caps btn--ghost" href="mailto:{email}">{i_mail}Gửi email tư vấn</a>
      </div>
    </div>
    <div class="infocard reveal" style="--d:90ms">
      <h3>Thông tin liên hệ</h3>
      <dl class="info">
        <div>{i_building}<dt>Đơn vị</dt><dd>{clinic}<br>{unit}</dd></div>
        <div>{i_pin}<dt>Địa chỉ</dt><dd>{address}</dd></div>
        <div>{i_phone}<dt>Hotline</dt><dd><a href="{tel}">{hotline}</a></dd></div>
        <div>{i_globe}<dt>Website</dt><dd><a href="{web_url}" target="_blank" rel="noopener">{web}</a></dd></div>
        <div>{i_mail}<dt>Email</dt><dd><a href="mailto:{email}">{email}</a></dd></div>
        <div>{i_license}<dt>Giấy phép hoạt động</dt><dd>{license}</dd></div>
      </dl>
      <button class="btn btn--ghost btn--block" type="button" data-open-toc aria-haspopup="dialog" aria-controls="muc-luc">{i_toc}Xem mục lục</button>
    </div>
  </div>
</section>'''.format(tel=TEL, hotline=HOTLINE, email=EMAIL, clinic=e(CLINIC), unit=e(UNIT),
                     address=e(ADDRESS_STREET.replace('P. Hòa Hưng', 'P.\u00a0Hòa\u00a0Hưng') + ', ' + ADDRESS_CITY.replace(' ', '\u00a0')),
                     web=WEBSITE_LABEL, web_url=WEBSITE_URL, license=e(LICENSE_NO),
                     i_phone=ico('phone'), i_mail=ico('mail'), i_building=ico('building-2'), i_pin=ico('map-pin'),
                     i_globe=ico('globe'), i_license=ico('file-badge'), i_toc=ico('table-of-contents'))


def footer():
    return '''
<footer class="foot">
  <div class="wrap foot__in">
    <div class="foot__brand">
      {logo}
      <p><b>{clinic}</b><span>{unit}</span></p>
    </div>
    <ul class="foot__meta">
      <li>{tagline}</li>
      <li>Giấy phép hoạt động: {license}</li>{imgnote}
    </ul>
    <a class="foot__top" href="#trang-bia">{i_up}Về trang bìa</a>
  </div>
</footer>'''.format(logo=logo(40, 'foot__logo'), clinic=e(CLINIC), unit=e(UNIT), tagline=e(TAGLINE),
                    license=e(LICENSE_NO), i_up=ico('arrow-up'),
                    imgnote='\n      <li>%s</li>' % e(IMAGE_NOTE) if IMAGE_NOTE else '')


def drawer(pkgs):
    sub = ''
    for i, p in enumerate(pkgs):
        sub += ('<li><a class="toc__pkg" href="#goi-%s"><span class="toc__thumb">%s</span>'
                '<span class="toc__tx"><b>%s</b><small>%s</small></span></a></li>') % (
            p['slug'], picture(p['photo'], '', '72px'), e(p['title']), e(p['focus']))
    sub += '<li><a class="toc__sublink" href="#bang-gia">Bảng giá trọn gói / người</a></li>'
    items = '<li><a class="toc__ch" href="#trang-bia" data-spy="trang-bia"><span class="toc__no" aria-hidden="true"></span><span class="toc__tx"><b>Trang bìa</b></span></a></li>'
    extra = {'cac-goi-kham': '<ol class="toc__sub">%s</ol>' % sub}
    small = {'lien-he': 'Tư vấn gói khám sức khỏe cho doanh nghiệp'}
    for cid, name, no in CHAPTERS:
        items += ('<li><a class="toc__ch" href="#%s" data-spy="%s"><span class="toc__no" aria-hidden="true">%d</span>'
                  '<span class="toc__tx"><b>%s</b>%s</span></a>%s</li>') % (
            cid, cid, no, e(name), '<small>%s</small>' % e(small[cid]) if cid in small else '', extra.get(cid, ''))
    return '''
<dialog class="drawer" id="muc-luc" aria-labelledby="h-muc-luc">
  <div class="drawer__in">
    <header class="drawer__head">
      <div>
        <p class="drawer__kicker">{tagline}</p>
        <h2 id="h-muc-luc">Mục lục</h2>
      </div>
      <button class="iconbtn" type="button" data-close-toc aria-label="Đóng mục lục">{i_x}</button>
    </header>
    <nav class="drawer__nav" aria-label="Mục lục">
      <ol class="toc">{items}</ol>
    </nav>
    <div class="drawer__foot">
      <button class="musicrow" type="button" data-music aria-pressed="false">{i_music}<span>Nhạc nền</span><span class="switch__ui" aria-hidden="true"></span></button>
      <a class="btn btn--teal btn--block" href="{tel}">{i_phone}Gọi {hotline}</a>
    </div>
  </div>
</dialog>'''.format(tagline=e(TAGLINE), items=items, tel=TEL, hotline=HOTLINE,
                    i_x=ico('x'), i_music=ico('music'), i_phone=ico('phone'))


# ---------------------------------------------------------------- Trang hoàn chỉnh
def asset_version(*paths):
    h = hashlib.sha1()
    for p in paths:
        with open(os.path.join(ROOT, p), 'rb') as f:
            h.update(f.read())
    return h.hexdigest()[:8]


def page(data, icons):
    pkgs, subjects = data['packages'], data['subjects']
    v = asset_version('assets/css/styles.css', 'assets/js/app.js')
    ld = {
        '@context': 'https://schema.org',
        '@type': 'MedicalClinic',
        'name': FULL_NAME,
        'url': WEBSITE_URL,
        'telephone': HOTLINE,
        'email': EMAIL,
        'logo': SITE_URL + 'assets/img/icon-192.png',
        'image': SITE_URL + 'assets/img/og-image.jpg',
        'address': {'@type': 'PostalAddress', 'streetAddress': ADDRESS_STREET,
                    'addressLocality': ADDRESS_CITY, 'addressCountry': 'VN'},
    }
    fonts = ''.join('<link rel="preload" href="assets/fonts/be-vietnam-pro-%s-%d-normal.woff2" as="font" type="font/woff2" crossorigin>\n'
                    % (sub, w) for w in (700, 400) for sub in ('latin', 'vietnamese'))
    head = '''<!doctype html>
<html lang="vi" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#0B3A45">
<meta name="format-detection" content="telephone=no">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:locale" content="vi_VN">
<meta property="og:site_name" content="{clinic}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{url}assets/img/og-image.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Sổ tay khám sức khỏe doanh nghiệp – {clinic}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="assets/img/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="32x32" href="assets/img/favicon-32.png">
<link rel="apple-touch-icon" href="assets/img/apple-touch-icon.png">
<link rel="manifest" href="site.webmanifest">
{fonts}<link rel="stylesheet" href="assets/css/styles.css?v={v}">
<script>document.documentElement.className='js';document.documentElement.setAttribute('data-subject','0')</script>
<script src="assets/js/app.js?v={v}" defer onerror="document.documentElement.className='no-js'"></script>
<script type="application/ld+json">{ld}</script>
</head>
<body>
<a class="skip" href="#noi-dung">Bỏ qua, tới nội dung chính</a>
'''.format(title=e(TITLE), desc=e(DESCRIPTION), url=SITE_URL, clinic=e(CLINIC), fonts=fonts, v=v,
           ld=json.dumps(ld, ensure_ascii=False, separators=(',', ':')))

    body = (sprite(icons) + header() + '\n<main id="noi-dung">' + cover(pkgs) + overview(pkgs, subjects)
            + packages(pkgs, subjects) + catalog(pkgs, subjects) + process(pkgs, subjects) + contact() + '\n</main>'
            + footer()
            + drawer(pkgs)
            + '\n<audio id="nhac-nen" loop preload="none" src="assets/audio/nhac-nen.mp3"></audio>\n</body>\n</html>\n')
    return head + body


def main():
    with open(os.path.join(ROOT, 'data', 'goi-kham.json'), encoding='utf-8') as f:
        data = json.load(f)
    with open(os.path.join(ROOT, 'tools', 'icons.json'), encoding='utf-8') as f:
        icons = json.load(f, object_pairs_hook=OrderedDict)

    # Kiểm tra dữ liệu trước khi dựng: số hạng mục khai báo phải khớp số dấu ✓ của từng đối tượng
    for p in data['packages']:
        real = [sum(1 for s in p['services'] if s['flags'][i] is True) for i in range(len(data['subjects']))]
        assert real == p['counts'], 'Số hạng mục khai báo không khớp danh mục: %s %s != %s' % (p['title'], real, p['counts'])

    # Hai thẻ "Có trong cả bốn gói" ở chương Tổng quan chỉ đúng khi các hạng mục dưới đây có đủ trong mọi gói
    common = ['Nội khoa', 'Ngoại khoa', 'Da liễu', 'Mắt', 'Tai mũi họng', 'Răng hàm mặt', 'Tổng phân tích tế bào máu ngoại vi',
              'Đường máu (Glucose)', 'AST (GOT)', 'ALT (GPT)', 'Urê', 'Creatinin', 'Tổng phân tích nước tiểu bằng máy tự động']
    for p in data['packages']:
        full = {s['item'] for s in p['services'] if all(f is True for f in s['flags'])}
        missing = [c for c in common if c not in full]
        assert not missing, 'Gói %s thiếu hạng mục chung: %s' % (p['title'], missing)

    out = page(data, icons)
    with open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(out)
    print('Đã dựng index.html (%d KB), %d gói, %d dòng hạng mục.' % (
        len(out.encode('utf-8')) // 1024, len(data['packages']), sum(len(p['services']) for p in data['packages'])))


if __name__ == '__main__':
    main()
