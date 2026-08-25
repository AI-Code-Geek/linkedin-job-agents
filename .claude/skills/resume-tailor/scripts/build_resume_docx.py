"""
Render a tailored resume DOCX from a JSON content spec (same schema as
data/master-resume-content.json). Content is passed in as-is — this
script only lays it out; it never invents or alters text.

Usage:
    python build_resume_docx.py <input_content.json> <output.docx>
"""
import json
import sys

from docx import Document
from docx.shared import Pt, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT


def set_font(run, size=10.5, bold=False, italic=False, color=None):
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.name = "Calibri"
    if color:
        run.font.color.rgb = color


def add_section_heading(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(4)
    run = p.add_run(text.upper())
    set_font(run, size=11.5, bold=True)
    p_border = p._p.get_or_add_pPr()
    return p


def build(content, out_path):
    doc = Document()
    section = doc.sections[0]
    section.top_margin = Inches(0.5)
    section.bottom_margin = Inches(0.5)
    section.left_margin = Inches(0.7)
    section.right_margin = Inches(0.7)

    header = content["header"]
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(header["name"])
    set_font(run, size=17, bold=True)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(header["tagline"])
    set_font(run, size=10.5, italic=True)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(header["location_line"])
    set_font(run, size=9.5)

    if header.get("links"):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = p.add_run(" • ".join(header["links"]))
        set_font(run, size=9.5)

    add_section_heading(doc, "Professional Summary")
    p = doc.add_paragraph()
    run = p.add_run(content["professional_summary"])
    set_font(run, size=10)

    if content.get("core_competencies"):
        add_section_heading(doc, "Core Competencies")
        p = doc.add_paragraph()
        run = p.add_run(" • ".join(content["core_competencies"]))
        set_font(run, size=10)

    if content.get("technical_skills"):
        add_section_heading(doc, "Technical Skills")
        for label, value in content["technical_skills"].items():
            p = doc.add_paragraph()
            p.paragraph_format.space_after = Pt(2)
            run = p.add_run(f"{label}: ")
            set_font(run, size=10, bold=True)
            run = p.add_run(value)
            set_font(run, size=10)

    add_section_heading(doc, "Professional Experience")
    for job in content["experience"]:
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(6)
        p.paragraph_format.space_after = Pt(0)
        tab_stops = p.paragraph_format.tab_stops
        tab_stops.add_tab_stop(Inches(6.1), WD_ALIGN_PARAGRAPH.RIGHT)
        run = p.add_run(f"{job['company']} — {job['location']}\t{job['dates']}")
        set_font(run, size=10.5, bold=True)

        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(2)
        run = p.add_run(job["title"])
        set_font(run, size=10, italic=True)

        for bullet in job["bullets"]:
            p = doc.add_paragraph(style="List Bullet")
            p.paragraph_format.space_after = Pt(2)
            run = p.add_run(bullet)
            set_font(run, size=10)

    if content.get("selected_solution_architecture_ai_initiatives"):
        add_section_heading(doc, "Selected Solution Architecture & AI Initiatives")
        for item in content["selected_solution_architecture_ai_initiatives"]:
            p = doc.add_paragraph(style="List Bullet")
            p.paragraph_format.space_after = Pt(2)
            run = p.add_run(item)
            set_font(run, size=10)

    if content.get("open_source_and_thought_leadership"):
        add_section_heading(doc, "Open Source & Thought Leadership")
        for item in content["open_source_and_thought_leadership"]:
            p = doc.add_paragraph(style="List Bullet")
            p.paragraph_format.space_after = Pt(2)
            run = p.add_run(item)
            set_font(run, size=10)

    if content.get("education_and_certifications"):
        add_section_heading(doc, "Education & Certifications")
        for item in content["education_and_certifications"]:
            p = doc.add_paragraph(style="List Bullet")
            p.paragraph_format.space_after = Pt(2)
            run = p.add_run(item)
            set_font(run, size=10)

    doc.save(out_path)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print("Usage: python build_resume_docx.py <input_content.json> <output.docx>")
        sys.exit(1)
    with open(sys.argv[1], "r", encoding="utf-8") as f:
        content = json.load(f)
    build(content, sys.argv[2])
    print(f"Wrote {sys.argv[2]}")
