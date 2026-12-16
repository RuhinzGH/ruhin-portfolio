/*
  The "Download résumé" button.

  It reads the important parts of this page (jobs, papers, projects, education, skills)
  and lays them out as a plain, two-page PDF with real text and working links.
  Change the website and the résumé changes with it: nothing is written twice.
  A project's one-line summary comes from data-resume in index.html.

  The PDF is made in the visitor's own browser with jsPDF, so nothing is uploaded.
*/

(function () {
  const one = (selector, from = document) => from.querySelector(selector);
  const all = (selector, from = document) => [...from.querySelectorAll(selector)];
  const text = (selector, from = document) => {
    const found = typeof selector === "string" ? one(selector, from) : selector;
    return found ? found.textContent.replace(/\s+/g, " ").trim() : "";
  };

  // ---------- Collect ----------

  function collect() {
    return {
      name: all("h1 span").map((part) => text(part)).join(" "),
      summary: text(".hero-copy p"),
      email: text(".email a"),
      github: one('#contact a[href^="https://github.com"]').href,
      education: {
        degree: text(".record h3"),
        place: text(".record h3 + p"),
        points: [
          `CGPA ${text(".cgpa strong")} out of 10. ${text(".cgpa + p").split(" Academic")[0].replace("That is ", "")}`,
          `${text(".award strong")}: ${text(".award").replace(text(".award strong"), "").trim()}`,
          ...all(".schools > div").map((s) => `${text("h4", s)}: ${text(".score", s)}, ${text("p", s)}. ${text(".score + p", s)}`.trim()),
        ],
      },
      jobs: all(".job").map((job) => ({
        title: text("h3", job), place: text(".company", job), dates: text(".dates", job),
        about: text(".company + p", job),
        numbers: all(".numbers div", job).map((n) => `${text("dd", n)} ${text("dt", n)}`).join(", "),
        points: all(".points li", job).map((li) => text(li)), tools: text(".stack", job),
      })),
      papers: all(".paper").map((paper) => ({
        title: text("h3", paper), position: text(".position", paper), authors: text(".authors", paper),
        venue: text(".venue", paper).split("DOI:")[0].trim(), doi: text(".venue a", paper), link: one(".venue a", paper).href,
      })),
      projects: all("[data-resume]").map((project) => {
        const link = one(".actions a", project);
        return { title: text("h3", project), summary: project.dataset.resume, link: link && link.href };
      }),
      skills: all(".group").map((group) => [text("h3", group), text("p", group)]),
      training: all(".training li").map((li) => `${text("strong", li)} (${text(li).replace(text("strong", li), "").trim()})`),
      leadership: { title: text(".role"), about: text(".role + p") },
    };
  }

  // ---------- Lay out ----------

  // Draws everything at one text size, and reports how many pages it needed
  function draw(data, size) {
    const pdf = new window.jspdf.jsPDF({ unit: "pt", format: "a4" });
    const left = 46, right = 549, top = 48, bottom = 798, width = right - left, line = size * 1.36;
    const INK = [20, 16, 34], SOFT = [85, 78, 108], VIOLET = [68, 24, 196];
    let y = top;

    const style = (bold, points = size, colour = INK) => { pdf.setFont("helvetica", bold ? "bold" : "normal"); pdf.setFontSize(points); pdf.setTextColor(...colour); };
    const room = (needed) => { if (y + needed > bottom) { pdf.addPage(); y = top; } };
    const paragraph = (words, { bold = false, colour = INK, points = size, indent = 0, link } = {}) => {
      style(bold, points, colour);
      for (const row of pdf.splitTextToSize(words, width - indent - 8)) {
        room(line);
        style(bold, points, colour);
        pdf.text(row, left + indent, y);
        if (link) pdf.link(left + indent, y - points, pdf.getTextWidth(row), points * 1.25, { url: link });
        y += points * 1.36;
      }
    };
    const bullet = (words) => { room(line); style(false); pdf.text("•", left + 3, y); paragraph(words, { indent: 13 }); };
    // A bold title on the left and something short on the right
    const titled = (title, side, keep = 3) => {
      room(line * keep);
      style(false, size, SOFT);
      const space = side ? pdf.getTextWidth(side) + 14 : 0;
      if (side) pdf.text(side, right, y, { align: "right" });
      style(true, size + 0.6);
      for (const row of pdf.splitTextToSize(title, width - space)) { pdf.text(row, left, y); y += (size + 0.6) * 1.32; }
    };
    const heading = (words) => {
      room(line * 5);
      y += size * 0.95;
      style(true, size + 2.2, VIOLET);
      pdf.text(words, left, y);
      pdf.setDrawColor(...VIOLET).setLineWidth(0.7).line(left, y + 4.5, right, y + 4.5);
      y += size * 2;
    };
    const gap = (amount = 0.45) => { y += size * amount; };

    // Name and contact
    style(true, 25);
    pdf.text(data.name, left, y + 4);
    y += 23;
    const contact = [[data.email, `mailto:${data.email}`], [data.github.replace("https://", ""), data.github], ["Delhi NCR, India"]];
    let x = left;
    contact.forEach(([words, link], i) => {
      style(false, size, link ? VIOLET : SOFT);
      pdf.text(words, x, y);
      const long = pdf.getTextWidth(words);
      if (link) pdf.link(x, y - size, long, size * 1.3, { url: link });
      x += long + 18;
    });
    y += line + 3;
    paragraph(data.summary);

    heading("Experience");
    data.jobs.forEach((job, i) => {
      if (i) gap(0.7);
      titled(job.title, job.dates, 4);
      paragraph(job.place, { colour: SOFT });
      if (job.about) paragraph(job.about);
      job.points.forEach(bullet);
      if (job.numbers) bullet(`In numbers: ${job.numbers}`);
      if (job.tools) paragraph(job.tools, { colour: SOFT, indent: 13 });
    });

    heading("Education");
    titled(data.education.degree);
    paragraph(data.education.place, { colour: SOFT });
    data.education.points.forEach(bullet);

    heading("Publications");
    data.papers.forEach((paper, i) => {
      if (i) gap();
      titled(paper.title, paper.position, 5);
      paragraph(paper.authors);
      paragraph(paper.venue, { colour: SOFT });
      paragraph(`DOI: ${paper.doi}`, { colour: VIOLET, link: paper.link });
    });

    heading("Projects");
    data.projects.forEach((project, i) => {
      if (i) gap();
      titled(project.title, "", 3);
      paragraph(project.summary);
      if (project.link) paragraph(project.link.replace("https://", "").replace(/\/$/, ""), { colour: VIOLET, link: project.link });
    });

    heading("Skills");
    data.skills.forEach(([name, list]) => {
      style(true);
      const start = pdf.getTextWidth(`${name}: `) , rows = pdf.splitTextToSize(`${name}: ${list}`, width);
      room(line * rows.length);
      pdf.text(`${name}:`, left, y);
      style(false);
      // The first row starts after the bold name; the rest use the full width
      const words = list.split(" ");
      let first = "";
      while (words.length && pdf.getTextWidth(`${first} ${words[0]}`) < width - start) first = `${first} ${words.shift()}`.trim();
      pdf.text(first, left + start, y);
      y += line;
      if (words.length) paragraph(words.join(" "));
    });

    heading("Certificates and training");
    paragraph(data.training.join(", "));

    heading("Leadership");
    titled(data.leadership.title);
    paragraph(data.leadership.about);

    pdf.setProperties({ title: `${data.name}: résumé`, author: data.name });
    return pdf;
  }

  // ---------- Download ----------

  // jsPDF is only fetched when somebody asks for the résumé
  const library = () => new Promise((done, failed) => {
    if (window.jspdf) return done();
    const script = document.createElement("script");
    script.src = "lib/jspdf.umd.min.js";
    script.onload = done;
    script.onerror = () => failed(new Error("lib/jspdf.umd.min.js is missing"));
    document.head.append(script);
  });

  async function makeResume() {
    await library();
    const data = collect();
    // Use the largest text that still fits on two pages
    for (let size = 10.4; ; size -= 0.2) {
      const pdf = draw(data, size);
      if (pdf.getNumberOfPages() <= 2 || size < 8.6) return pdf;
    }
  }

  all("[data-download-resume]").forEach((button) => button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      (await makeResume()).save(`${text("h1").replace(/\s+/g, "_")}_Resume.pdf`);
      toast("Résumé downloaded");
    } catch (error) {
      console.warn("The résumé could not be made:", error.message);
      window.print();                // the browser can still save the page as a PDF
    } finally {
      button.disabled = false;
    }
  }));
})();
