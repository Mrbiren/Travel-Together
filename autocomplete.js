const INDIAN_CITIES = [
  "Mumbai", "Delhi", "Bangalore", "Hyderabad", "Ahmedabad", "Chennai", "Kolkata", "Surat", "Pune", "Jaipur", 
  "Lucknow", "Nagpur", "Indore", "Thane", "Bhopal", "Visakhapatnam", "Patna", "Vadodara", "Agra", "Nashik", 
  "Varanasi", "Srinagar", "Amritsar", "Navi Mumbai", "Ranchi", "Jabalpur", "Gwalior", "Jodhpur", "Raipur", 
  "Guwahati", "Chandigarh", "Mysore", "Gurgaon", "Bhubaneswar", "Noida", "Kochi", "Dehradun", "Udaipur", 
  "Goa", "Manali", "Rishikesh", "Shimla", "Ladakh", "Leh", "Gangtok", "Munnar", "Alleppey", "Ooty", 
  "Kodaikanal", "Darjeeling", "Coorg", "Pondicherry", "Andaman", "Lakshadweep", "Hampi", "Jaisalmer", 
  "Haridwar", "Pushkar", "Auli", "Khajuraho", "Madurai", "Tirupati", "Mahabaleshwar", "Lonavala", "Kashid", 
  "Alibaug", "Daman", "Diu", "Dharamshala", "Dalhousie", "Kasol", "Spiti Valley", "Tawang", "Ziro", "Cherrapunji", 
  "Shillong", "Kaziranga", "Sundarbans", "Gokarna", "Varkala", "Kanyakumari", "Rameshwaram", "Mysuru", 
  "Badami", "Belur", "Halebidu", "Jog Falls", "Bandipur", "Kabini", "Chikmagalur", "Agumbe", "Murudeshwar"
];

function setupAutocomplete(inputId, data) {
  const input = document.getElementById(inputId);
  if (!input) return;

  const wrapper = input.parentElement;
  // Ensure wrapper has the right class
  if (!wrapper.classList.contains("autocomplete-wrapper")) {
    wrapper.classList.add("autocomplete-wrapper");
  }

  const list = document.createElement("div");
  list.className = "autocomplete-list";
  wrapper.appendChild(list);

  let currentFocus = -1;

  input.addEventListener("input", function(e) {
    const val = this.value;
    closeAllLists();
    if (!val) return;
    currentFocus = -1;

    const matches = data.filter(item => 
      item.toLowerCase().includes(val.toLowerCase())
    ).slice(0, 10); 

    matches.forEach(match => {
      const item = document.createElement("div");
      item.className = "autocomplete-item";
      
      const lowerMatch = match.toLowerCase();
      const lowerVal = val.toLowerCase();
      let highlightedText = "";

      // Prioritize highlighting the prefix for a cleaner "full word" look
      if (lowerMatch.startsWith(lowerVal)) {
        highlightedText = `<strong>${match.substring(0, val.length)}</strong>${match.substring(val.length)}`;
      } else {
        // Global match for other occurrences
        const reg = new RegExp(`(${val})`, 'gi');
        highlightedText = match.replace(reg, "<strong>$1</strong>");
      }
      
      item.innerHTML = `<i class="fa-solid fa-location-dot" style="margin-right:10px; opacity:0.7;"></i><span>${highlightedText}</span>`;
      
      item.addEventListener("click", function() {
        input.value = match;
        closeAllLists();
        // Trigger generic change event
        input.dispatchEvent(new Event('change'));
        input.dispatchEvent(new Event('input'));
      });
      list.appendChild(item);
    });
  });

  input.addEventListener("keydown", function(e) {
    const items = list.getElementsByClassName("autocomplete-item");
    if (e.keyCode === 40) { // DOWN
      currentFocus++;
      addActive(items);
    } else if (e.keyCode === 38) { // UP
      currentFocus--;
      addActive(items);
    } else if (e.keyCode === 13) { // ENTER
      if (currentFocus > -1) {
        e.preventDefault();
        if (items[currentFocus]) items[currentFocus].click();
      }
    }
  });

  function addActive(items) {
    if (!items) return false;
    removeActive(items);
    if (currentFocus >= items.length) currentFocus = 0;
    if (currentFocus < 0) currentFocus = (items.length - 1);
    items[currentFocus].classList.add("active");
    items[currentFocus].scrollIntoView({ block: "nearest" });
  }

  function removeActive(items) {
    for (let i = 0; i < items.length; i++) {
          items[i].classList.remove("active");
    }
  }

  function closeAllLists(elmnt) {
    const x = document.getElementsByClassName("autocomplete-list");
    for (let i = 0; i < x.length; i++) {
      if (elmnt != x[i] && elmnt != input) {
        x[i].innerHTML = "";
      }
    }
  }

  document.addEventListener("click", function(e) {
    closeAllLists(e.target);
  });
}

// Initialize on load
function initAutocomplete() {
    console.log("Initializing Autocomplete system...");
    setupAutocomplete("source", INDIAN_CITIES);
    setupAutocomplete("dest", INDIAN_CITIES);
    setupAutocomplete("search-source", INDIAN_CITIES);
    setupAutocomplete("search-dest", INDIAN_CITIES);
    console.log("Autocomplete system attached to inputs.");
}

if (document.readyState === 'loading') {
    document.addEventListener("DOMContentLoaded", initAutocomplete);
} else {
    initAutocomplete();
}
