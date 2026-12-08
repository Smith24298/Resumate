"""Generate LaTeX from validated, structured resume content.

The output uses the same macro contract as the frontend preview LaTeX view so the
compiled PDF and on-screen source stay aligned.
"""

from __future__ import annotations

import re
from typing import Any

LATEX_SPECIALS = {
    "\\": r"\textbackslash{}",
    "&": r"\&",
    "%": r"\%",
    "$": r"\$",
    "#": r"\#",
    "_": r"\_",
    "{": r"\{",
    "}": r"\}",
    "~": r"\textasciitilde{}",
    "^": r"\textasciicircum{}",
}


def escape_latex(text: str | None) -> str:
    if not text:
        return ""
    return re.sub(
        r"[\\&%$#_{}~^]", lambda m: LATEX_SPECIALS.get(m.group(0), m.group(0)), text
    )


def is_safe_href(value: str) -> bool:
    return bool(
        re.match(r"^(https?:\/\/|mailto:)", value.strip(), re.I)
    ) and not re.search(r"[\s{}]", value.strip())


def format_date_range(range_obj: dict[str, Any] | None) -> str:
    if not isinstance(range_obj, dict):
        return ""
    start = str(range_obj.get("start") or "").strip()
    end_raw = range_obj.get("end")
    end = "Present" if range_obj.get("current") else str(end_raw or "").strip()
    if start and end:
        return f"{start} -- {end}"
    return start or end


def rich_text_to_latex(node: Any) -> str:
    if node is None:
        return ""
    if isinstance(node, str):
        return escape_latex(node)
    if not isinstance(node, dict):
        return ""

    def render(current: dict[str, Any]) -> str:
        node_type = current.get("type")
        if node_type == "text":
            output = escape_latex(str(current.get("text") or ""))
            for mark in current.get("marks") or []:
                if not isinstance(mark, dict):
                    continue
                mark_type = mark.get("type")
                if mark_type == "bold":
                    output = f"\\textbf{{{output}}}"
                elif mark_type == "italic":
                    output = f"\\textit{{{output}}}"
                elif mark_type == "underline":
                    output = f"\\uline{{{output}}}"
                elif mark_type == "link":
                    attrs = (
                        mark.get("attrs") if isinstance(mark.get("attrs"), dict) else {}
                    )
                    href = str(attrs.get("href") or "")
                    if is_safe_href(href):
                        output = f"\\href{{{escape_latex(href)}}}{{{output}}}"
            return output

        children = "".join(
            render(child)
            for child in (current.get("content") or [])
            if isinstance(child, dict)
        )
        if node_type == "paragraph":
            return f"{children}\n\n" if children else ""
        if node_type == "bulletList":
            return (
                f"\\begin{{itemize}}[leftmargin=*,noitemsep]\n"
                f"{children}\\end{{itemize}}\n"
            )
        if node_type == "orderedList":
            return (
                f"\\begin{{enumerate}}[leftmargin=*,noitemsep]\n"
                f"{children}\\end{{enumerate}}\n"
            )
        if node_type == "listItem":
            return f"  \\item {children.strip()}\n"
        if node_type == "hardBreak":
            return "\\\\\n"
        return children

    return render(node).strip()


def _margin_to_latex(margin: str) -> str:
    if margin == "compact":
        return "margin=0.5in"
    if margin == "wide":
        return "margin=1.0in"
    return "margin=0.75in"


def _font_size_to_latex(font_size: Any) -> str:
    try:
        size = int(font_size)
    except (TypeError, ValueError):
        size = 10
    if size <= 9:
        return "9pt"
    if size >= 12:
        return "11pt"
    return "10pt"


def _safe_accent(accent: Any) -> str:
    value = str(accent or "")
    if re.match(r"^#[0-9a-fA-F]{6}$", value):
        return value[1:].upper()
    return "176F62"


def _body_to_latex(body: Any) -> str:
    if body is None:
        body = {"type": "doc", "content": [{"type": "paragraph"}]}
    return rich_text_to_latex(body)


def generate_section_latex(section: dict[str, Any]) -> str:
    shape = section.get("shape")
    data = section.get("data") if isinstance(section.get("data"), dict) else {}

    if shape == "header":
        contacts: list[str] = []
        phone = str(data.get("phone") or "").strip()
        email = str(data.get("email") or "").strip()
        location = str(data.get("location") or "").strip()
        if phone:
            contacts.append(escape_latex(phone))
        if email:
            contacts.append(
                f"\\href{{mailto:{escape_latex(email)}}}{{{escape_latex(email)}}}"
            )
        if location:
            contacts.append(escape_latex(location))
        for link in data.get("links") or []:
            if not isinstance(link, dict):
                continue
            label = str(link.get("label") or "").strip()
            url = str(link.get("url") or "").strip()
            if label and is_safe_href(url):
                contacts.append(
                    f"\\href{{{escape_latex(url)}}}{{{escape_latex(label)}}}"
                )
        full_name = escape_latex(str(data.get("fullName") or ""))
        return f"\\resumeHeader{{{full_name}}}{{{' $|$ '.join(contacts)}}}"

    lines = [f"\\resumeSection{{{escape_latex(str(section.get('title') or ''))}}}"]

    if shape == "richtext":
        body = _body_to_latex(data.get("body"))
        if body:
            lines.append(body)

    elif shape == "entries":
        for item in data.get("items") or []:
            if not isinstance(item, dict):
                continue
            body = _body_to_latex(item.get("body")).replace("\n\n", "\\par ")
            date_range = item.get("dateRange")
            formatted_date = format_date_range(
                date_range if isinstance(date_range, dict) else None
            )
            lines.append(
                "\\resumeEntry{"
                f"{escape_latex(str(item.get('title') or ''))}"
                "}{"
                f"{escape_latex(str(item.get('subtitle') or ''))}"
                "}{"
                f"{escape_latex(str(item.get('location') or ''))}"
                "}{"
                f"{escape_latex(formatted_date)}"
                "}{"
                f"{body}"
                "}"
            )

    elif shape == "bullets":
        lines.append("\\resumeBullets")
        for item in data.get("items") or []:
            if not isinstance(item, dict):
                continue
            text = _body_to_latex(item.get("text")).replace("\n\n", " ")
            if text:
                lines.append(f"  \\item {text}")
        lines.append("\\resumeBulletsEnd")

    elif shape == "grouped":
        for group in data.get("groups") or []:
            if not isinstance(group, dict):
                continue
            label = str(group.get("label") or "").strip()
            values = [
                escape_latex(str(v))
                for v in (group.get("values") or [])
                if str(v).strip()
            ]
            if label and values:
                lines.append(
                    f"\\resumeGroup{{{escape_latex(label)}}}{{{', '.join(values)}}}"
                )

    lines.append("\\resumeSectionEnd")
    return "\n".join(lines)


CLASSIC_HEADER_MACRO = r"""\newcommand{\resumeHeader}[2]{%
  \begin{center}{\Huge\bfseries #1}\\[3pt]{\large\color{accent}#2}\end{center}%
}"""

MODERN_HEADER_MACRO = r"""\newcommand{\resumeHeader}[2]{%
  \begin{flushleft}{\Huge\bfseries\color{accent}#1}\\[2pt]{\large #2}\end{flushleft}%
}"""

PREAMBLE = r"""\documentclass[%FONT%,letterpaper]{article}
% Template: %TEMPLATE%
\usepackage[%MARGIN%]{geometry}
\usepackage[hidelinks]{hyperref}
\usepackage{enumitem}
\usepackage{xcolor}
\usepackage[normalem]{ulem}
\usepackage{etoolbox}
%FONT_SETUP%
\definecolor{accent}{HTML}{%ACCENT%}

% Contract macros. The HTML preview and this source are generated
% from the same document.
%HEADER_MACRO%
\newcommand{\resumeSection}[1]{\par\medskip\noindent{\large\bfseries\color{accent}#1}\par\hrule\smallskip}
\newcommand{\resumeSectionEnd}{\par\bigskip}
\newcommand{\resumeEntry}[5]{%
  \par\noindent\textbf{#1}%
  \ifstrempty{#2}{}{~\textit{#2}}%
  \ifstrempty{#3}{}{~#3}%
  \ifstrempty{#4}{}{\hfill#4}\par#5%
}
\newcommand{\resumeBullets}{\begin{itemize}[leftmargin=*,noitemsep]}
\newcommand{\resumeBulletsEnd}{\end{itemize}}
\newcommand{\resumeGroup}[2]{\par\noindent\textbf{#1:} #2\par}

\pagestyle{empty}
\setlength{\parindent}{0pt}
"""


def generate_latex(document: dict[str, Any]) -> str:
    template = (
        document.get("template") if isinstance(document.get("template"), dict) else {}
    )
    options = (
        template.get("options") if isinstance(template.get("options"), dict) else {}
    )
    template_id = str(template.get("id") or "classic").lower()
    # `technical` shares the modern single-column styling in the HTML preview.
    modern = template_id in {"modern", "technical"}

    preamble = (
        PREAMBLE.replace("%FONT%", _font_size_to_latex(options.get("fontSize", 10)))
        .replace("%MARGIN%", _margin_to_latex(str(options.get("margin") or "normal")))
        .replace("%ACCENT%", _safe_accent(options.get("accent", "#176F62")))
        .replace("%TEMPLATE%", "modern" if modern else "classic")
        .replace(
            "%FONT_SETUP%",
            "\\renewcommand{\\familydefault}{\\sfdefault}\n" if modern else "",
        )
        .replace(
            "%HEADER_MACRO%", MODERN_HEADER_MACRO if modern else CLASSIC_HEADER_MACRO
        )
    )

    body: list[str] = []
    header = None
    for section in document.get("sections") or []:
        if isinstance(section, dict) and section.get("shape") == "header":
            header = section
            break

    if header and header.get("visible", True):
        data = header.get("data") if isinstance(header.get("data"), dict) else {}
        contacts: list[str] = []
        location = str(data.get("location") or "").strip()
        phone = str(data.get("phone") or "").strip()
        email = str(data.get("email") or "").strip()
        if location:
            contacts.append(escape_latex(location))
        if phone:
            contacts.append(escape_latex(phone))
        if email:
            contacts.append(
                f"\\href{{mailto:{escape_latex(email)}}}{{{escape_latex(email)}}}"
            )
        for link in data.get("links") or []:
            if not isinstance(link, dict):
                continue
            label = str(link.get("label") or "").strip()
            url = str(link.get("url") or "").strip()
            if is_safe_href(url) and label:
                contacts.append(
                    f"\\href{{{escape_latex(url)}}}{{{escape_latex(label)}}}"
                )
        full_name = escape_latex(str(data.get("fullName") or ""))
        contacts_text = " $|$ ".join(contacts)
        body.append(f"\\resumeHeader{{{full_name}}}{{{contacts_text}}}")

    for section in document.get("sections") or []:
        if not isinstance(section, dict):
            continue
        if not section.get("visible", True) or section.get("shape") == "header":
            continue
        body.append(generate_section_latex(section))

    return (
        f"{preamble}\n\\begin{{document}}\n\n"
        f"{chr(10).join(body)}\n\n\\end{{document}}\n"
    )
