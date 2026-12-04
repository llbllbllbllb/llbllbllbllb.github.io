const filter = document.querySelector(".terminal-input");
const search = filter.querySelector("input");
const reset = filter.querySelector(".reset-command");
const status = document.querySelector("#log-state");
const records = Array.from(document.querySelectorAll(".entry"), (entry) => ({
  entry,
  text: entry.textContent.toLowerCase().replace(/\s+/g, " ")
}));

function updateResults() {
  const query = search.value.trim().toLowerCase();
  const terms = query.split(/\s+/);
  let visible = 0;

  for (const record of records) {
    const matches = terms.every((term) => record.text.includes(term));
    record.entry.hidden = !matches;
    if (matches) visible += 1;
  }

  reset.hidden = search.value.length === 0;
  status.textContent = query ? `${visible} / ${records.length} matches` : `${records.length} entries`;
}

filter.addEventListener("submit", (event) => event.preventDefault());
search.addEventListener("input", updateResults);
reset.addEventListener("click", () => {
  search.value = "";
  updateResults();
  search.focus();
});

updateResults();
filter.hidden = false;
