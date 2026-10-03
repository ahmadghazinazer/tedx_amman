#!/usr/bin/env python3
"""Generate the branded TEDxAmman 2027 technical proposal PDF from Markdown."""

from __future__ import annotations

import html
import re
from pathlib import Path

from PIL import Image, ImageChops
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    BaseDocTemplate,
    CondPageBreak,
    Frame,
    Image as RLImage,
    KeepTogether,
    PageBreak,
    PageTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "docs" / "TEDxAMMAN_2027_WEBSITE_PROPOSAL_AND_TECHNICAL_DOCUMENTATION.md"
OUTPUT = ROOT / "output" / "pdf" / "TEDxAmman_2027_Website_Proposal_and_Technical_Documentation_2026-08-09.pdf"
TMP = ROOT / "tmp" / "pdfs"
LOGO = ROOT / "src" / "assets" / "TEDxAmman_logo.png"

PAGE_W, PAGE_H = A4
RED = colors.HexColor("#E62B1E")
BLACK = colors.HexColor("#050505")
PANEL = colors.HexColor("#111111")
LINE = colors.HexColor("#2A2A2A")
WHITE = colors.HexColor("#FFFFFF")
BODY = colors.HexColor("#D0D0D0")
MUTED = colors.HexColor("#8A8A8A")


def normalize_text(value: str) -> str:
    return (
        value.replace("\u2013", "-")
        .replace("\u2014", "-")
        .replace("\u2011", "-")
        .replace("\u2018", "'")
        .replace("\u2019", "'")
        .replace("\u201c", '"')
        .replace("\u201d", '"')
        .replace("\u00d7", "x")
        .replace("\u2192", "->")
        .replace("\u2190", "<-")
        .replace("\u2026", "...")
        .replace("\u00b7", "|")
    )


def inline_markup(value: str) -> str:
    value = normalize_text(value.strip())
    escaped = html.escape(value)
    escaped = re.sub(r"`([^`]+)`", r'<font name="Courier" color="#FFFFFF">\1</font>', escaped)
    escaped = re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", escaped)
    escaped = re.sub(r"\*([^*]+)\*", r"<i>\1</i>", escaped)
    escaped = re.sub(r"\[([^]]+)\]\((https?://[^)]+)\)", r'<link href="\2" color="#E62B1E"><u>\1</u></link>', escaped)
    return escaped


def crop_logo() -> Path:
    TMP.mkdir(parents=True, exist_ok=True)
    out = TMP / "tedxamman-logo-cropped.png"
    image = Image.open(LOGO).convert("RGB")
    background = Image.new("RGB", image.size, (255, 255, 255))
    difference = ImageChops.difference(image, background).convert("L")
    difference = difference.point(lambda pixel: 255 if pixel > 18 else 0)
    box = difference.getbbox()
    if box:
        margin = 24
        box = (
            max(0, box[0] - margin),
            max(0, box[1] - margin),
            min(image.width, box[2] + margin),
            min(image.height, box[3] + margin),
        )
        image = image.crop(box)
    image.save(out, optimize=True)
    return out


def page_background(canvas, doc):
    canvas.saveState()
    canvas.setFillColor(BLACK)
    canvas.rect(0, 0, PAGE_W, PAGE_H, fill=1, stroke=0)
    canvas.setFillColor(RED)
    canvas.rect(0, PAGE_H - 4 * mm, PAGE_W, 4 * mm, fill=1, stroke=0)
    canvas.setStrokeColor(LINE)
    canvas.line(18 * mm, 15 * mm, PAGE_W - 18 * mm, 15 * mm)
    canvas.setFillColor(MUTED)
    canvas.setFont("Helvetica", 7.5)
    canvas.drawString(18 * mm, 9.5 * mm, "TEDxAmman 2027 | Technical Architecture and Operations")
    canvas.drawRightString(PAGE_W - 18 * mm, 9.5 * mm, f"{doc.page}")
    canvas.restoreState()


def make_styles():
    base = getSampleStyleSheet()
    return {
        "cover_kicker": ParagraphStyle("CoverKicker", parent=base["Normal"], fontName="Helvetica-Bold", fontSize=10, leading=14, textColor=RED, alignment=TA_CENTER, spaceAfter=8),
        "cover_title": ParagraphStyle("CoverTitle", parent=base["Title"], fontName="Helvetica-Bold", fontSize=29, leading=34, textColor=WHITE, alignment=TA_CENTER, spaceAfter=12),
        "cover_subtitle": ParagraphStyle("CoverSubtitle", parent=base["Normal"], fontName="Helvetica", fontSize=13, leading=19, textColor=BODY, alignment=TA_CENTER),
        "h1": ParagraphStyle("H1", parent=base["Heading1"], fontName="Helvetica-Bold", fontSize=24, leading=29, textColor=WHITE, spaceAfter=10),
        "h2": ParagraphStyle("H2", parent=base["Heading2"], fontName="Helvetica-Bold", fontSize=18, leading=23, textColor=WHITE, spaceBefore=5, spaceAfter=10, borderColor=RED, borderWidth=0, borderPadding=0),
        "h3": ParagraphStyle("H3", parent=base["Heading3"], fontName="Helvetica-Bold", fontSize=12.5, leading=17, textColor=RED, spaceBefore=7, spaceAfter=6),
        "body": ParagraphStyle("Body", parent=base["BodyText"], fontName="Helvetica", fontSize=9.2, leading=14, textColor=BODY, spaceAfter=7, allowWidows=0, allowOrphans=0),
        "bullet": ParagraphStyle("Bullet", parent=base["BodyText"], fontName="Helvetica", fontSize=9.1, leading=13.5, leftIndent=12, firstLineIndent=-8, bulletIndent=1, textColor=BODY, spaceAfter=4),
        "quote": ParagraphStyle("Quote", parent=base["BodyText"], fontName="Helvetica-Oblique", fontSize=9.2, leading=14.5, leftIndent=11, rightIndent=8, borderColor=RED, borderWidth=2, borderPadding=8, backColor=PANEL, textColor=WHITE, spaceAfter=8),
        "code": ParagraphStyle("Code", parent=base["Code"], fontName="Courier", fontSize=6.9, leading=10, leftIndent=7, rightIndent=7, borderColor=LINE, borderWidth=0.7, borderPadding=7, backColor=PANEL, textColor=colors.HexColor("#E6E6E6"), spaceAfter=8),
        "table_head": ParagraphStyle("TableHead", parent=base["Normal"], fontName="Helvetica-Bold", fontSize=7.2, leading=9.2, textColor=WHITE),
        "table_body": ParagraphStyle("TableBody", parent=base["Normal"], fontName="Helvetica", fontSize=6.9, leading=9.2, textColor=BODY),
    }


def markdown_table(rows: list[list[str]], styles) -> Table:
    columns = max(len(row) for row in rows)
    padded = [row + [""] * (columns - len(row)) for row in rows]
    rendered = []
    for row_index, row in enumerate(padded):
        style = styles["table_head"] if row_index == 0 else styles["table_body"]
        rendered.append([Paragraph(inline_markup(cell), style) for cell in row])
    available = PAGE_W - 36 * mm
    widths = [available / columns] * columns
    table = Table(rendered, colWidths=widths, repeatRows=1, hAlign="LEFT")
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), RED),
        ("BACKGROUND", (0, 1), (-1, -1), PANEL),
        ("TEXTCOLOR", (0, 0), (-1, -1), WHITE),
        ("GRID", (0, 0), (-1, -1), 0.45, LINE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return table


def parse_markdown(text: str, styles) -> list:
    lines = text.splitlines()
    story = []
    index = 0
    first_h1 = True
    first_h2 = True
    in_code = False
    code_lines: list[str] = []

    while index < len(lines):
        raw = lines[index]
        stripped = raw.strip()

        if stripped.startswith("```"):
            if in_code:
                story.append(Paragraph(html.escape(normalize_text("\n".join(code_lines))).replace("\n", "<br/>"), styles["code"]))
                code_lines = []
                in_code = False
            else:
                in_code = True
            index += 1
            continue
        if in_code:
            code_lines.append(raw)
            index += 1
            continue

        if not stripped or stripped == "---":
            index += 1
            continue

        if stripped.startswith("|") and index + 1 < len(lines) and re.match(r"^\s*\|?\s*:?-+", lines[index + 1]):
            rows = []
            rows.append([cell.strip() for cell in stripped.strip("|").split("|")])
            index += 2
            while index < len(lines) and lines[index].strip().startswith("|"):
                rows.append([cell.strip() for cell in lines[index].strip().strip("|").split("|")])
                index += 1
            story.extend([markdown_table(rows, styles), Spacer(1, 7)])
            continue

        if stripped.startswith("# "):
            if first_h1:
                first_h1 = False
            else:
                story.append(PageBreak())
            story.append(Paragraph(inline_markup(stripped[2:]), styles["h1"]))
        elif stripped.startswith("## "):
            if first_h2:
                first_h2 = False
            else:
                story.append(CondPageBreak(58 * mm))
                story.append(Spacer(1, 5 * mm))
            story.append(Paragraph(inline_markup(stripped[3:]), styles["h2"]))
            story.append(Table([[""]], colWidths=[32 * mm], rowHeights=[1.2 * mm], style=TableStyle([("BACKGROUND", (0, 0), (-1, -1), RED)])))
            story.append(Spacer(1, 7))
        elif stripped.startswith("### "):
            story.append(Paragraph(inline_markup(stripped[4:]), styles["h3"]))
        elif stripped.startswith("> "):
            story.append(Paragraph(inline_markup(stripped[2:]), styles["quote"]))
        elif re.match(r"^[-*]\s+", stripped):
            story.append(Paragraph(inline_markup(re.sub(r"^[-*]\s+", "", stripped)), styles["bullet"], bulletText="-"))
        elif re.match(r"^\d+\.\s+", stripped):
            marker, content = stripped.split(". ", 1)
            story.append(Paragraph(inline_markup(content), styles["bullet"], bulletText=f"{marker}."))
        else:
            paragraph_lines = [stripped]
            while index + 1 < len(lines):
                next_line = lines[index + 1].strip()
                if not next_line or next_line.startswith(("#", "|", "```", "> ", "- ", "* ")) or re.match(r"^\d+\.\s+", next_line):
                    break
                paragraph_lines.append(next_line)
                index += 1
            story.append(Paragraph(inline_markup(" ".join(paragraph_lines)), styles["body"]))
        index += 1
    return story


def build_pdf():
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    styles = make_styles()
    logo_path = crop_logo()

    document = BaseDocTemplate(
        str(OUTPUT),
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=16 * mm,
        bottomMargin=20 * mm,
        title="TEDxAmman 2027 Website Proposal and Technical Documentation",
        author="TEDxAmman",
        subject="Architecture, security, administration, operations, email, invitations, and deployment",
    )
    frame = Frame(18 * mm, 18 * mm, PAGE_W - 36 * mm, PAGE_H - 37 * mm, id="main")
    document.addPageTemplates([PageTemplate(id="tedx", frames=[frame], onPage=page_background)])

    logo = RLImage(str(logo_path), width=132 * mm, height=28 * mm)
    logo.hAlign = "CENTER"
    cover = [
        Spacer(1, 47 * mm),
        logo,
        Spacer(1, 25 * mm),
        Paragraph("OFFICIAL PLATFORM DOCUMENTATION", styles["cover_kicker"]),
        Paragraph("2027 Website Proposal, Architecture, Security & Operations", styles["cover_title"]),
        Paragraph("A complete technical and operational reference for the public conference website and protected administration platform.", styles["cover_subtitle"]),
        Spacer(1, 24 * mm),
        Table(
            [[Paragraph("PRODUCTION RELEASE", styles["table_head"]), Paragraph("9 AUGUST 2026", styles["table_head"])]],
            colWidths=[66 * mm, 66 * mm],
            style=TableStyle([
                ("BACKGROUND", (0, 0), (-1, -1), PANEL),
                ("BOX", (0, 0), (-1, -1), 0.7, LINE),
                ("INNERGRID", (0, 0), (-1, -1), 0.7, LINE),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 10),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
            ]),
        ),
        PageBreak(),
    ]
    markdown = SOURCE.read_text(encoding="utf-8")
    body_start = markdown.find("## 1. Executive summary")
    if body_start < 0:
        raise RuntimeError("Expected documentation heading was not found")
    story = cover + parse_markdown(markdown[body_start:], styles)
    document.build(story)
    print(OUTPUT)


if __name__ == "__main__":
    build_pdf()
