
const STORAGE_KEY = "taskflow-tasks";

const taskForm = document.getElementById("taskForm");
const taskInput = document.getElementById("taskInput");
const dueDateInput = document.getElementById("dueDate");
const priorityInput = document.getElementById("priority");
const taskList = document.getElementById("taskList");
const emptyState = document.getElementById("emptyState");
const searchInput = document.getElementById("searchInput");

let activeFilter = "all";
let searchQuery = "";
let tasks = loadTasks();

// Load saved tasks from the browser.
function loadTasks() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);

        if (!saved) return [];

        const parsed = JSON.parse(saved);

        if (!Array.isArray(parsed)) return [];

        return parsed.filter(task =>
            task &&
            typeof task.id === "string" &&
            typeof task.title === "string" &&
            typeof task.completed === "boolean" &&
            ["high", "medium", "low"].includes(task.priority)
        );
    } catch (error) {
        console.error("Could not load saved tasks:", error);
        return [];
    }
}

// Save tasks whenever something changes.
function saveTasks() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (error) {
        alert("Could not save tasks. Check your browser storage.");
        console.error(error);
    }
}

// Get today's date in local time.
function getToday() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

// Display the date at the top of the dashboard.
document.getElementById("todayText").textContent =
    new Date().toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });

// Add a new task.
taskForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const title = taskInput.value.trim();

    if (!title) {
        taskInput.focus();
        return;
    }

    const newTask = {
        id: crypto.randomUUID(),
        title: title,
        dueDate: dueDateInput.value,
        priority: priorityInput.value,
        completed: false,
        createdAt: Date.now()
    };

    tasks.unshift(newTask);
    saveTasks();

    taskInput.value = "";
    dueDateInput.value = "";
    priorityInput.value = "medium";

    activeFilter = "all";
    searchQuery = "";
    searchInput.value = "";

    renderTasks();
    taskInput.focus();
});

// Prevent task titles from being interpreted as HTML.
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

// Format a saved due date for display.
function formatDueDate(dateString) {
    if (!dateString) return "";

    const [year, month, day] = dateString.split("-").map(Number);

    return new Date(year, month - 1, day).toLocaleDateString(
        "en-IN",
        {
            day: "numeric",
            month: "short",
            year: "numeric"
        }
    );
}

// Build the task card.
function createTaskHTML(task) {
    const title = escapeHTML(task.title);
    const priority = escapeHTML(task.priority);
    const priorityLabel =
        priority.charAt(0).toUpperCase() + priority.slice(1);

    let dueHTML = "";

    if (task.dueDate) {
        const isOverdue =
            !task.completed && task.dueDate < getToday();

        const dueClass = isOverdue ? "due-badge overdue" : "due-badge";
        const dueLabel = isOverdue
            ? `Overdue · ${formatDueDate(task.dueDate)}`
            : `Due ${formatDueDate(task.dueDate)}`;

        dueHTML = `
            <span class="${dueClass}">
                ${escapeHTML(dueLabel)}
            </span>
        `;
    }

    return `
        <article class="task-item ${task.completed ? "done" : ""}">
            <input
                class="task-check"
                type="checkbox"
                data-action="toggle"
                data-id="${task.id}"
                aria-label="Complete ${title}"
                ${task.completed ? "checked" : ""}
            >

            <div class="task-details">
                <p class="task-title">${title}</p>
                <div class="task-meta">
                    <span class="priority-badge priority-${priority}">
                        ${priorityLabel} priority
                    </span>
                    ${dueHTML}
                </div>
            </div>

            <div class="task-actions">
                <button
                    class="icon-button"
                    data-action="edit"
                    data-id="${task.id}"
                    aria-label="Edit ${title}"
                    title="Edit task"
                >✎</button>

                <button
                    class="icon-button delete"
                    data-action="delete"
                    data-id="${task.id}"
                    aria-label="Delete ${title}"
                    title="Delete task"
                >×</button>
            </div>
        </article>
    `;
}

// Update dashboard numbers and progress.
function updateDashboard() {
    const total = tasks.length;
    const completed = tasks.filter(task => task.completed).length;
    const pending = total - completed;

    const percentage = total === 0
        ? 0
        : Math.round((completed / total) * 100);

    document.getElementById("totalCount").textContent = total;
    document.getElementById("completedCount").textContent = completed;
    document.getElementById("pendingCount").textContent = pending;
    document.getElementById("progressPercent").textContent =
        `${percentage}%`;

    const progressFill = document.getElementById("progressFill");
    progressFill.style.width = `${percentage}%`;

    const progressTrack = document.getElementById("progressTrack");
    progressTrack.setAttribute("aria-valuenow", percentage);

    const caption = document.getElementById("progressCaption");

    if (total === 0) {
        caption.textContent = "Let's get started!";
    } else if (completed === total) {
        caption.textContent = "Amazing! All your tasks are complete.";
    } else {
        caption.textContent =
            `${completed} of ${total} tasks completed. Keep going!`;
    }
}

// Display the tasks based on the selected filter and search.
function renderTasks() {
    updateDashboard();

    const filteredTasks = tasks.filter(task => {
        const matchesFilter =
            activeFilter === "all" ||
            (activeFilter === "pending" && !task.completed) ||
            (activeFilter === "completed" && task.completed);

        const matchesSearch = task.title
            .toLowerCase()
            .includes(searchQuery.toLowerCase());

        return matchesFilter && matchesSearch;
    });

    taskList.innerHTML = filteredTasks
        .map(createTaskHTML)
        .join("");

    document.getElementById("visibleCount").textContent =
        `${filteredTasks.length} ${
            filteredTasks.length === 1 ? "task" : "tasks"
        }`;

    const hasVisibleTasks = filteredTasks.length > 0;
    emptyState.style.display = hasVisibleTasks ? "none" : "block";
    taskList.style.display = hasVisibleTasks ? "grid" : "none";

    const emptyTitle = document.getElementById("emptyTitle");
    const emptyMessage = document.getElementById("emptyMessage");

    if (searchQuery && !hasVisibleTasks) {
        emptyTitle.textContent = "No matching tasks";
        emptyMessage.textContent = "Try another search term.";
    } else if (activeFilter === "completed" && !hasVisibleTasks) {
        emptyTitle.textContent = "Nothing completed yet";
        emptyMessage.textContent = "Finish a task and it will appear here.";
    } else if (activeFilter === "pending" && !hasVisibleTasks) {
        emptyTitle.textContent = "All caught up!";
        emptyMessage.textContent = "You have no pending tasks in this list.";
    } else {
        emptyTitle.textContent = "Your space is ready!";
        emptyMessage.textContent =
            "Add your first task above and make today productive.";
    }

    // Keep both sets of filter buttons synchronized.
    document.querySelectorAll("[data-filter]").forEach(button => {
        const isActive = button.dataset.filter === activeFilter;

        button.classList.toggle("active", isActive);

        if (button.classList.contains("nav-link")) {
            if (isActive) {
                button.setAttribute("aria-current", "page");
            } else {
                button.removeAttribute("aria-current");
            }
        }
    });
}

// Handle completing, editing, and deleting tasks.
taskList.addEventListener("click", function (event) {
    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const { action, id } = button.dataset;
    const task = tasks.find(item => item.id === id);

    if (!task) return;

    if (action === "edit") {
        const updatedTitle = prompt("Edit your task:", task.title);

        if (updatedTitle === null) return;

        if (!updatedTitle.trim()) {
            alert("Task name cannot be empty.");
            return;
        }

        task.title = updatedTitle.trim();
    }

    if (action === "delete") {
        const confirmed = confirm(
            `Are you sure you want to delete "${task.title}"?`
        );

        if (!confirmed) return;

        tasks = tasks.filter(item => item.id !== id);
    }

    saveTasks();
    renderTasks();
});

// Handle task completion checkboxes.
taskList.addEventListener("change", function (event) {
    const checkbox = event.target.closest(
        'input[data-action="toggle"]'
    );

    if (!checkbox) return;

    const task = tasks.find(item => item.id === checkbox.dataset.id);

    if (!task) return;

    task.completed = checkbox.checked;

    saveTasks();
    renderTasks();
});

// Handle all filter buttons.
document.querySelectorAll("[data-filter]").forEach(button => {
    button.addEventListener("click", function () {
        activeFilter = button.dataset.filter;
        renderTasks();
    });
});

// Search tasks as you type.
searchInput.addEventListener("input", function () {
    searchQuery = searchInput.value.trim();
    renderTasks();
});

// Show the initial dashboard.
renderTasks();
