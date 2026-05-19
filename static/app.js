const API = '/api';

let state = {
    projects: [],
    literature: [],
    citations: [],
    notes: [],
    experiments: [],
    achievements: [],
    expenses: [],
    currentProject: null,
    currentEditing: null
};

let forceGraph = null;

document.addEventListener('DOMContentLoaded', () => {
    initTabs();
    initForms();
    loadAllData();
});

function initTabs() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;
            document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            document.getElementById(tab).classList.add('active');
            if (tab === 'citations') {
                setTimeout(initForceGraph, 100);
            }
        });
    });
}

function initForms() {
    document.getElementById('project-form').addEventListener('submit', handleProjectSubmit);
    document.getElementById('subtask-form').addEventListener('submit', handleSubtaskSubmit);
    document.getElementById('milestone-form').addEventListener('submit', handleMilestoneSubmit);
    document.getElementById('literature-form').addEventListener('submit', handleLiteratureSubmit);
    document.getElementById('citation-form').addEventListener('submit', handleCitationSubmit);
    document.getElementById('note-form').addEventListener('submit', handleNoteSubmit);
    document.getElementById('experiment-form').addEventListener('submit', handleExperimentSubmit);
    document.getElementById('achievement-form').addEventListener('submit', handleAchievementSubmit);
    document.getElementById('expense-form').addEventListener('submit', handleExpenseSubmit);
}

async function loadAllData() {
    await Promise.all([
        loadProjects(),
        loadLiterature(),
        loadCitations(),
        loadNotes(),
        loadExperiments(),
        loadAchievements(),
        loadExpenses()
    ]);
    populateProjectFilters();
    populateLiteratureFilters();
    renderProjects();
    renderLiterature();
    renderCitations();
    renderNotes();
    renderExperiments();
    renderAchievements();
    renderExpenses();
}

async function apiCall(url, method = 'GET', data = null) {
    const options = {
        method,
        headers: { 'Content-Type': 'application/json' }
    };
    if (data) options.body = JSON.stringify(data);
    const res = await fetch(API + url, options);
    return await res.json();
}

async function loadProjects() {
    state.projects = await apiCall('/projects');
}

async function loadLiterature() {
    state.literature = await apiCall('/literature');
}

async function loadCitations() {
    state.citations = await apiCall('/citations');
}

async function loadNotes() {
    state.notes = await apiCall('/notes');
}

async function loadExperiments() {
    state.experiments = await apiCall('/experiments');
}

async function loadAchievements() {
    state.achievements = await apiCall('/achievements');
}

async function loadExpenses() {
    state.expenses = await apiCall('/expenses');
}

function populateProjectFilters() {
    const selects = ['lit-project-filter', 'exp-project-filter', 'ach-project-filter', 'expense-project-filter'];
    selects.forEach(id => {
        const select = document.getElementById(id);
        if (!select) return;
        const current = select.value;
        select.innerHTML = '<option value="">所有项目</option>';
        state.projects.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = p.name;
            select.appendChild(opt);
        });
        select.value = current;
    });

    const modalSelects = ['literature-project', 'experiment-project', 'achievement-project', 'expense-project'];
    modalSelects.forEach(id => {
        const select = document.getElementById(id);
        if (!select) return;
        select.innerHTML = '';
        state.projects.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = p.name;
            select.appendChild(opt);
        });
    });
}

function populateLiteratureFilters() {
    const selects = ['note-literature', 'citing-paper', 'cited-paper'];
    selects.forEach(id => {
        const select = document.getElementById(id);
        if (!select) return;
        select.innerHTML = '';
        state.literature.forEach(l => {
            const opt = document.createElement('option');
            opt.value = l.id;
            opt.textContent = `${l.title} (${l.year || '未知年份'})`;
            select.appendChild(opt);
        });
    });

    const noteFilter = document.getElementById('note-literature-filter');
    if (noteFilter) {
        const current = noteFilter.value;
        noteFilter.innerHTML = '<option value="">所有文献</option>';
        state.literature.forEach(l => {
            const opt = document.createElement('option');
            opt.value = l.id;
            opt.textContent = l.title;
            noteFilter.appendChild(opt);
        });
        noteFilter.value = current;
    }
}

function formatMoney(fen) {
    return '¥' + (fen / 100).toFixed(2);
}

function formatDate(dateStr) {
    if (!dateStr) return '-';
    return dateStr.split('T')[0];
}

function truncate(str, len = 100) {
    if (!str) return str;
    return str.length > len ? str.substring(0, len) + '...' : str;
}

function renderProjects() {
    const container = document.getElementById('projects-list');
    if (!state.projects || !state.projects.length) {
        container.innerHTML = '<div class="empty-state">暂无项目，点击右上角按钮创建</div>';
        return;
    }
    container.innerHTML = state.projects.map(p => `
        <div class="card">
            <div class="card-header">
                <h3>${escapeHtml(p.name)}</h3>
                <span class="status-badge status-${p.status}">${p.status}</span>
            </div>
            <p><strong>负责人:</strong> ${escapeHtml(p.leader)}</p>
            <p><strong>研究方向:</strong> ${escapeHtml(p.research_field || '-')}</p>
            <p><strong>日期:</strong> ${formatDate(p.start_date)} ~ ${formatDate(p.end_date)}</p>
            <p><strong>预算:</strong> ${formatMoney(p.budget)}</p>
            <div class="meta">
                <span class="tag">${getProjectStats(p.id)}</span>
            </div>
            <div class="actions">
                <button class="btn-secondary" onclick="viewProject(${p.id})">详情</button>
                <button class="btn-secondary" onclick="editProject(${p.id})">编辑</button>
                <button class="btn-danger" onclick="deleteProject(${p.id})">删除</button>
            </div>
        </div>
    `).join('');
}

function getProjectStats(projectId) {
    const subtasks = state.subtasks ? state.subtasks.filter(s => s.project_id === projectId) : [];
    const milestones = state.milestones ? state.milestones.filter(m => m.project_id === projectId) : [];
    return `${subtasks.length} 子任务 / ${milestones.length} 里程碑`;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function openProjectModal(project = null) {
    state.currentProject = project;
    document.getElementById('project-modal-title').textContent = project ? '编辑项目' : '新建项目';
    document.getElementById('project-id').value = project ? project.id : '';
    document.getElementById('project-name').value = project ? project.name : '';
    document.getElementById('project-leader').value = project ? project.leader : '';
    document.getElementById('project-start').value = project ? project.start_date : '';
    document.getElementById('project-end').value = project ? project.end_date : '';
    document.getElementById('project-budget').value = project ? project.budget : 0;
    document.getElementById('project-field').value = project ? project.research_field : '';
    document.getElementById('project-status').value = project ? project.status : '进行中';
    document.getElementById('project-details').style.display = project ? 'block' : 'none';
    if (project) {
        loadProjectSubtasks(project.id);
        loadProjectMilestones(project.id);
    }
    openModal('project-modal');
}

async function loadProjectSubtasks(projectId) {
    const subtasks = await apiCall(`/subtasks?project_id=${projectId}`);
    state.subtasks = subtasks;
    const container = document.getElementById('subtasks-list');
    if (!subtasks.length) {
        container.innerHTML = '<p style="color:#999;">暂无子任务</p>';
        return;
    }
    container.innerHTML = subtasks.map(s => `
        <div class="subtask-item">
            <div class="subtask-info">
                <strong>${escapeHtml(s.name)}</strong>
                <span class="status-badge status-${s.status}" style="margin-left:8px;">${s.status}</span>
                ${s.due_date ? `<small style="color:#888;margin-left:8px;">截止: ${formatDate(s.due_date)}</small>` : ''}
            </div>
            <div class="subtask-actions">
                <button class="btn-secondary" onclick="editSubtask(${s.id})">编辑</button>
                <button class="btn-danger" onclick="deleteSubtask(${s.id})">删除</button>
            </div>
        </div>
    `).join('');
}

async function loadProjectMilestones(projectId) {
    const milestones = await apiCall(`/milestones?project_id=${projectId}`);
    state.milestones = milestones;
    const container = document.getElementById('milestones-list');
    if (!milestones.length) {
        container.innerHTML = '<p style="color:#999;">暂无里程碑</p>';
        return;
    }
    container.innerHTML = milestones.map(m => `
        <div class="milestone-item">
            <div class="milestone-info">
                <strong>${escapeHtml(m.name)}</strong>
                ${m.completed ? '<span class="tag success" style="margin-left:8px;">已完成</span>' : '<span class="tag" style="margin-left:8px;">进行中</span>'}
                ${m.target_date ? `<small style="color:#888;margin-left:8px;">目标: ${formatDate(m.target_date)}</small>` : ''}
            </div>
            <div class="milestone-actions">
                <button class="btn-secondary" onclick="editMilestone(${m.id})">编辑</button>
                <button class="btn-danger" onclick="deleteMilestone(${m.id})">删除</button>
            </div>
        </div>
    `).join('');
}

async function handleProjectSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('project-id').value;
    const data = {
        name: document.getElementById('project-name').value,
        leader: document.getElementById('project-leader').value,
        start_date: document.getElementById('project-start').value,
        end_date: document.getElementById('project-end').value,
        budget: parseInt(document.getElementById('project-budget').value) || 0,
        research_field: document.getElementById('project-field').value,
        status: document.getElementById('project-status').value
    };
    if (id) {
        await apiCall(`/projects/${id}`, 'PUT', data);
    } else {
        await apiCall('/projects', 'POST', data);
    }
    closeModal('project-modal');
    await loadProjects();
    populateProjectFilters();
    renderProjects();
}

function viewProject(id) {
    const project = state.projects.find(p => p.id === id);
    if (project) {
        openProjectModal(project);
    }
}

function editProject(id) {
    const project = state.projects.find(p => p.id === id);
    if (project) {
        openProjectModal(project);
    }
}

async function deleteProject(id) {
    if (!confirm('确定删除此项目？')) return;
    await apiCall(`/projects/${id}`, 'DELETE');
    await loadAllData();
    populateProjectFilters();
    renderProjects();
}

let currentSubtask = null;

function openSubtaskModal(subtask = null) {
    currentSubtask = subtask;
    document.getElementById('subtask-id').value = subtask ? subtask.id : '';
    document.getElementById('subtask-name').value = subtask ? subtask.name : '';
    document.getElementById('subtask-status').value = subtask ? subtask.status : '待开始';
    document.getElementById('subtask-due').value = subtask ? subtask.due_date : '';
    openModal('subtask-modal');
}

async function handleSubtaskSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('subtask-id').value;
    const data = {
        project_id: state.currentProject.id,
        name: document.getElementById('subtask-name').value,
        status: document.getElementById('subtask-status').value,
        due_date: document.getElementById('subtask-due').value
    };
    if (id) {
        await apiCall(`/subtasks/${id}`, 'PUT', data);
    } else {
        await apiCall('/subtasks', 'POST', data);
    }
    closeModal('subtask-modal');
    loadProjectSubtasks(state.currentProject.id);
}

async function editSubtask(id) {
    const subtask = state.subtasks.find(s => s.id === id);
    if (subtask) {
        openSubtaskModal(subtask);
    }
}

async function deleteSubtask(id) {
    if (!confirm('确定删除此子任务？')) return;
    await apiCall(`/subtasks/${id}`, 'DELETE');
    loadProjectSubtasks(state.currentProject.id);
}

let currentMilestone = null;

function openMilestoneModal(milestone = null) {
    currentMilestone = milestone;
    document.getElementById('milestone-id').value = milestone ? milestone.id : '';
    document.getElementById('milestone-name').value = milestone ? milestone.name : '';
    document.getElementById('milestone-desc').value = milestone ? milestone.description : '';
    document.getElementById('milestone-date').value = milestone ? milestone.target_date : '';
    document.getElementById('milestone-completed').checked = milestone ? milestone.completed : false;
    openModal('milestone-modal');
}

async function handleMilestoneSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('milestone-id').value;
    const data = {
        project_id: state.currentProject.id,
        name: document.getElementById('milestone-name').value,
        description: document.getElementById('milestone-desc').value,
        target_date: document.getElementById('milestone-date').value,
        completed: document.getElementById('milestone-completed').checked
    };
    if (id) {
        await apiCall(`/milestones/${id}`, 'PUT', data);
    } else {
        await apiCall('/milestones', 'POST', data);
    }
    closeModal('milestone-modal');
    loadProjectMilestones(state.currentProject.id);
}

async function editMilestone(id) {
    const milestone = state.milestones.find(m => m.id === id);
    if (milestone) {
        openMilestoneModal(milestone);
    }
}

async function deleteMilestone(id) {
    if (!confirm('确定删除此里程碑？')) return;
    await apiCall(`/milestones/${id}`, 'DELETE');
    loadProjectMilestones(state.currentProject.id);
}

function renderLiterature() {
    const filter = document.getElementById('lit-project-filter').value;
    let items = state.literature || [];
    if (filter) {
        items = state.literature.filter(l => {
            return state.projectLiterature && state.projectLiterature.some(pl => pl.literature_id === l.id && pl.project_id == filter);
        });
    }
    const container = document.getElementById('literature-list');
    if (!items.length) {
        container.innerHTML = '<div class="empty-state">暂无文献</div>';
        return;
    }
    container.innerHTML = items.map(l => `
        <div class="card">
            <h3>${escapeHtml(l.title)}</h3>
            <p><strong>作者:</strong> ${escapeHtml(l.authors || '-')}</p>
            <p><strong>期刊:</strong> ${escapeHtml(l.journal || '-')} ${l.year ? `(${l.year})` : ''}</p>
            ${l.doi ? `<p><strong>DOI:</strong> ${escapeHtml(l.doi)}</p>` : ''}
            ${l.keywords ? `<p><strong>关键词:</strong> ${escapeHtml(l.keywords)}</p>` : ''}
            ${l.abstract ? `<p><strong>摘要:</strong> ${escapeHtml(truncate(l.abstract, 150))}</p>` : ''}
            <div class="meta">
                ${l.pdf_url ? `<a href="${l.pdf_url}" target="_blank" class="tag">查看PDF</a>` : ''}
                <span class="tag">创建于 ${formatDate(l.created_at)}</span>
            </div>
            <div class="actions">
                <button class="btn-secondary" onclick="editLiterature(${l.id})">编辑</button>
                <button class="btn-danger" onclick="deleteLiterature(${l.id})">删除</button>
            </div>
        </div>
    `).join('');
}

async function filterLiterature() {
    const projectId = document.getElementById('lit-project-filter').value;
    if (projectId) {
        state.literature = await apiCall(`/literature?project_id=${projectId}`);
    } else {
        await loadLiterature();
    }
    renderLiterature();
}

function openLiteratureModal(literature = null) {
    state.currentEditing = literature;
    document.getElementById('literature-modal-title').textContent = literature ? '编辑文献' : '录入文献';
    document.getElementById('literature-id').value = literature ? literature.id : '';
    document.getElementById('literature-doi').value = literature ? literature.doi : '';
    document.getElementById('literature-title').value = literature ? literature.title : '';
    document.getElementById('literature-authors').value = literature ? literature.authors : '';
    document.getElementById('literature-journal').value = literature ? literature.journal : '';
    document.getElementById('literature-year').value = literature ? literature.year : '';
    document.getElementById('literature-keywords').value = literature ? literature.keywords : '';
    document.getElementById('literature-abstract').value = literature ? literature.abstract : '';
    document.getElementById('literature-pdf').value = literature ? literature.pdf_url : '';
    openModal('literature-modal');
}

async function handleLiteratureSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('literature-id').value;
    const data = {
        doi: document.getElementById('literature-doi').value,
        title: document.getElementById('literature-title').value,
        authors: document.getElementById('literature-authors').value,
        journal: document.getElementById('literature-journal').value,
        year: parseInt(document.getElementById('literature-year').value) || null,
        keywords: document.getElementById('literature-keywords').value,
        abstract: document.getElementById('literature-abstract').value,
        pdf_url: document.getElementById('literature-pdf').value
    };
    let saved;
    if (id) {
        saved = await apiCall(`/literature/${id}`, 'PUT', data);
    } else {
        saved = await apiCall('/literature', 'POST', data);
    }
    const projectSelect = document.getElementById('literature-project');
    const selectedProjects = Array.from(projectSelect.selectedOptions).map(o => parseInt(o.value));
    for (const pid of selectedProjects) {
        await apiCall('/project-literature', 'POST', { project_id: pid, literature_id: saved.id });
    }
    closeModal('literature-modal');
    await loadLiterature();
    populateLiteratureFilters();
    renderLiterature();
}

function editLiterature(id) {
    const lit = state.literature.find(l => l.id === id);
    if (lit) {
        openLiteratureModal(lit);
    }
}

async function deleteLiterature(id) {
    if (!confirm('确定删除此文献？')) return;
    await apiCall(`/literature/${id}`, 'DELETE');
    await loadAllData();
    populateLiteratureFilters();
    renderLiterature();
    renderCitations();
}

function renderCitations() {
    const container = document.getElementById('citations-list');
    if (!state.citations || !state.citations.length) {
        container.innerHTML = '<p style="color:#999;text-align:center;padding:2rem;">暂无引用关系</p>';
        return;
    }
    container.innerHTML = state.citations.map(c => {
        const citing = state.literature.find(l => l.id === c.citing_paper_id);
        const cited = state.literature.find(l => l.id === c.cited_paper_id);
        if (!citing || !cited) return '';
        return `
            <div class="citation-item">
                <div class="citation-text">
                    <span>${escapeHtml(truncate(citing.title, 30))}</span>
                    <span class="arrow">→</span>
                    <span>${escapeHtml(truncate(cited.title, 30))}</span>
                </div>
                <button class="btn-danger" onclick="deleteCitation(${c.id})">删除</button>
            </div>
        `;
    }).join('');
}

function openCitationModal() {
    openModal('citation-modal');
}

async function handleCitationSubmit(e) {
    e.preventDefault();
    const data = {
        citing_paper_id: parseInt(document.getElementById('citing-paper').value),
        cited_paper_id: parseInt(document.getElementById('cited-paper').value)
    };
    await apiCall('/citations', 'POST', data);
    closeModal('citation-modal');
    await loadCitations();
    renderCitations();
    if (forceGraph) {
        forceGraph.updateData();
    }
}

async function deleteCitation(id) {
    if (!confirm('确定删除此引用关系？')) return;
    await apiCall(`/citations/${id}`, 'DELETE');
    await loadCitations();
    renderCitations();
    if (forceGraph) {
        forceGraph.updateData();
    }
}

function renderNotes() {
    const filter = document.getElementById('note-literature-filter').value;
    let items = state.notes || [];
    if (filter) {
        items = state.notes.filter(n => n.literature_id == filter);
    }
    const container = document.getElementById('notes-list');
    if (!items.length) {
        container.innerHTML = '<div class="empty-state">暂无笔记</div>';
        return;
    }
    container.innerHTML = items.map(n => {
        const lit = state.literature.find(l => l.id === n.literature_id);
        return `
            <div class="card">
                <h3>${lit ? escapeHtml(truncate(lit.title, 50)) : '未知文献'}</h3>
                ${n.section ? `<p><strong>章节:</strong> ${escapeHtml(n.section)}</p>` : ''}
                ${n.highlight ? `<div class="highlight-quote">${escapeHtml(n.highlight)}</div>` : ''}
                <div class="note-comment">${escapeHtml(n.comment)}</div>
                <div class="meta">
                    <span class="tag">${formatDate(n.created_at)}</span>
                </div>
                <div class="actions">
                    <button class="btn-secondary" onclick="editNote(${n.id})">编辑</button>
                    <button class="btn-danger" onclick="deleteNote(${n.id})">删除</button>
                </div>
            </div>
        `;
    }).join('');
}

async function filterNotes() {
    const litId = document.getElementById('note-literature-filter').value;
    if (litId) {
        state.notes = await apiCall(`/notes?literature_id=${litId}`);
    } else {
        await loadNotes();
    }
    renderNotes();
}

function openNoteModal(note = null) {
    state.currentEditing = note;
    document.getElementById('note-modal-title').textContent = note ? '编辑笔记' : '新建笔记';
    document.getElementById('note-id').value = note ? note.id : '';
    document.getElementById('note-literature').value = note ? note.literature_id : (state.literature[0] ? state.literature[0].id : '');
    document.getElementById('note-section').value = note ? note.section : '';
    document.getElementById('note-highlight').value = note ? note.highlight : '';
    document.getElementById('note-comment').value = note ? note.comment : '';
    openModal('note-modal');
}

async function handleNoteSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('note-id').value;
    const data = {
        literature_id: parseInt(document.getElementById('note-literature').value),
        section: document.getElementById('note-section').value,
        highlight: document.getElementById('note-highlight').value,
        comment: document.getElementById('note-comment').value
    };
    if (id) {
        await apiCall(`/notes/${id}`, 'PUT', data);
    } else {
        await apiCall('/notes', 'POST', data);
    }
    closeModal('note-modal');
    await loadNotes();
    renderNotes();
}

function editNote(id) {
    const note = state.notes.find(n => n.id === id);
    if (note) {
        openNoteModal(note);
    }
}

async function deleteNote(id) {
    if (!confirm('确定删除此笔记？')) return;
    await apiCall(`/notes/${id}`, 'DELETE');
    await loadNotes();
    renderNotes();
}

function renderExperiments() {
    const filter = document.getElementById('exp-project-filter').value;
    let items = state.experiments || [];
    if (filter) {
        items = state.experiments.filter(e => e.project_id == filter);
    }
    const container = document.getElementById('experiments-list');
    if (!items.length) {
        container.innerHTML = '<div class="empty-state">暂无实验记录</div>';
        return;
    }
    container.innerHTML = items.map(e => {
        const project = state.projects.find(p => p.id === e.project_id);
        return `
            <div class="card">
                <div class="card-header">
                    <h3>${escapeHtml(e.description)}</h3>
                    <span class="experiment-version">v${e.version_num || 1}</span>
                </div>
                <p><strong>项目:</strong> ${project ? escapeHtml(project.name) : '未知'}</p>
                <p><strong>日期:</strong> ${formatDate(e.date)}</p>
                ${e.parameters ? `<p><strong>参数:</strong> ${escapeHtml(truncate(e.parameters, 100))}</p>` : ''}
                ${e.results ? `<p><strong>结果:</strong> ${escapeHtml(truncate(e.results, 100))}</p>` : ''}
                ${e.image_url ? `<p><img src="${e.image_url}" style="max-width:100%;border-radius:8px;margin-top:0.5rem;"></p>` : ''}
                <div class="meta">
                    ${e.literature_ids ? `<span class="tag">关联文献: ${e.literature_ids}</span>` : ''}
                    ${e.parent_id ? `<span class="tag">基于版本 #${e.parent_id}</span>` : ''}
                </div>
                <div class="actions">
                    <button class="btn-secondary" onclick="editExperiment(${e.id})">新版</button>
                    <button class="btn-secondary" onclick="viewExperimentHistory(${e.id})">历史</button>
                    <button class="btn-danger" onclick="deleteExperiment(${e.id})">删除</button>
                </div>
            </div>
        `;
    }).join('');
}

async function filterExperiments() {
    const projectId = document.getElementById('exp-project-filter').value;
    if (projectId) {
        state.experiments = await apiCall(`/experiments?project_id=${projectId}`);
    } else {
        await loadExperiments();
    }
    renderExperiments();
}

function openExperimentModal(exp = null) {
    state.currentEditing = exp;
    document.getElementById('experiment-modal-title').textContent = exp ? '创建新版本' : '新建实验记录';
    document.getElementById('experiment-id').value = exp ? exp.id : '';
    document.getElementById('experiment-project').value = exp ? exp.project_id : (state.projects[0] ? state.projects[0].id : '');
    document.getElementById('experiment-date').value = exp ? exp.date : '';
    document.getElementById('experiment-desc').value = exp ? exp.description : '';
    document.getElementById('experiment-params').value = exp ? exp.parameters : '';
    document.getElementById('experiment-results').value = exp ? exp.results : '';
    document.getElementById('experiment-image').value = exp ? exp.image_url : '';
    document.getElementById('experiment-literature').value = exp ? exp.literature_ids : '';
    document.getElementById('experiment-version').value = exp ? (exp.version_num || 1) + 1 : 1;
    openModal('experiment-modal');
}

async function handleExperimentSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('experiment-id').value;
    const data = {
        project_id: parseInt(document.getElementById('experiment-project').value),
        date: document.getElementById('experiment-date').value,
        description: document.getElementById('experiment-desc').value,
        parameters: document.getElementById('experiment-params').value,
        results: document.getElementById('experiment-results').value,
        image_url: document.getElementById('experiment-image').value,
        literature_ids: document.getElementById('experiment-literature').value,
        version: parseInt(document.getElementById('experiment-version').value) || 1
    };
    if (id) {
        await apiCall(`/experiments/${id}`, 'PUT', data);
    } else {
        await apiCall('/experiments', 'POST', data);
    }
    closeModal('experiment-modal');
    await loadExperiments();
    renderExperiments();
}

function editExperiment(id) {
    const exp = state.experiments.find(e => e.id === id);
    if (exp) {
        openExperimentModal(exp);
    }
}

async function deleteExperiment(id) {
    if (!confirm('确定删除此实验记录？')) return;
    await apiCall(`/experiments/${id}`, 'DELETE');
    await loadExperiments();
    renderExperiments();
}

async function viewExperimentHistory(id) {
    const history = await apiCall(`/experiments/${id}/history`);
    if (!history || !history.length) {
        alert('没有历史版本');
        return;
    }
    let html = `<h3>实验历史版本 (共 ${history.length} 个版本)</h3><div style="max-height:60vh;overflow-y:auto;">`;
    history.forEach((v, idx) => {
        html += `
            <div style="padding:1rem;margin-bottom:0.8rem;border:1px solid #eee;border-radius:8px;background:#fafafa;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem;">
                    <strong>版本 v${v.version_num}</strong>
                    <span style="color:#888;font-size:0.85rem;">${formatDate(v.created_at)}</span>
                </div>
                ${v.parent_id ? `<p style="color:#666;font-size:0.85rem;margin-bottom:0.3rem;">父版本: #${v.parent_id}</p>` : '<p style="color:#666;font-size:0.85rem;margin-bottom:0.3rem;">初始版本</p>'}
                ${v.date ? `<p style="margin:0.2rem 0;"><strong>日期:</strong> ${formatDate(v.date)}</p>` : ''}
                ${v.parameters ? `<p style="margin:0.2rem 0;"><strong>参数:</strong> ${escapeHtml(truncate(v.parameters, 80))}</p>` : ''}
                ${v.results ? `<p style="margin:0.2rem 0;"><strong>结果:</strong> ${escapeHtml(truncate(v.results, 80))}</p>` : ''}
            </div>
        `;
    });
    html += '</div>';
    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.innerHTML = `<div class="modal-content"><span class="close">&times;</span>${html}</div>`;
    document.body.appendChild(modal);
    modal.querySelector('.close').onclick = () => modal.remove();
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
}

function renderAchievements() {
    const filter = document.getElementById('ach-project-filter').value;
    let items = state.achievements || [];
    if (filter) {
        items = state.achievements.filter(a => a.project_id == filter);
    }
    const container = document.getElementById('achievements-list');
    if (!items.length) {
        container.innerHTML = '<div class="empty-state">暂无成果</div>';
        return;
    }
    container.innerHTML = items.map(a => {
        const project = state.projects.find(p => p.id === a.project_id);
        return `
            <div class="card">
                <div class="card-header">
                    <h3>${escapeHtml(a.title)}</h3>
                    <span class="tag">${a.type}</span>
                </div>
                <p><strong>项目:</strong> ${project ? escapeHtml(project.name) : '未知'}</p>
                ${a.authors ? `<p><strong>作者:</strong> ${escapeHtml(a.authors)}</p>` : ''}
                ${a.publication_date ? `<p><strong>发表日期:</strong> ${formatDate(a.publication_date)}</p>` : ''}
                ${a.details ? `<p><strong>详情:</strong> ${escapeHtml(truncate(a.details, 150))}</p>` : ''}
                <div class="actions">
                    <button class="btn-secondary" onclick="editAchievement(${a.id})">编辑</button>
                    <button class="btn-danger" onclick="deleteAchievement(${a.id})">删除</button>
                </div>
            </div>
        `;
    }).join('');
}

async function filterAchievements() {
    const projectId = document.getElementById('ach-project-filter').value;
    if (projectId) {
        state.achievements = await apiCall(`/achievements?project_id=${projectId}`);
    } else {
        await loadAchievements();
    }
    renderAchievements();
}

function openAchievementModal(ach = null) {
    state.currentEditing = ach;
    document.getElementById('achievement-modal-title').textContent = ach ? '编辑成果' : '成果登记';
    document.getElementById('achievement-id').value = ach ? ach.id : '';
    document.getElementById('achievement-project').value = ach ? ach.project_id : (state.projects[0] ? state.projects[0].id : '');
    document.getElementById('achievement-type').value = ach ? ach.type : '论文';
    document.getElementById('achievement-title').value = ach ? ach.title : '';
    document.getElementById('achievement-authors').value = ach ? ach.authors : '';
    document.getElementById('achievement-date').value = ach ? ach.publication_date : '';
    document.getElementById('achievement-details').value = ach ? ach.details : '';
    document.getElementById('achievement-experiments').value = ach ? ach.experiment_ids : '';
    openModal('achievement-modal');
}

async function handleAchievementSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('achievement-id').value;
    const data = {
        project_id: parseInt(document.getElementById('achievement-project').value),
        type: document.getElementById('achievement-type').value,
        title: document.getElementById('achievement-title').value,
        authors: document.getElementById('achievement-authors').value,
        publication_date: document.getElementById('achievement-date').value,
        details: document.getElementById('achievement-details').value,
        experiment_ids: document.getElementById('achievement-experiments').value
    };
    if (id) {
        await apiCall(`/achievements/${id}`, 'PUT', data);
    } else {
        await apiCall('/achievements', 'POST', data);
    }
    closeModal('achievement-modal');
    await loadAchievements();
    renderAchievements();
}

function editAchievement(id) {
    const ach = state.achievements.find(a => a.id === id);
    if (ach) {
        openAchievementModal(ach);
    }
}

async function deleteAchievement(id) {
    if (!confirm('确定删除此成果？')) return;
    await apiCall(`/achievements/${id}`, 'DELETE');
    await loadAchievements();
    renderAchievements();
}

function renderExpenses() {
    const filter = document.getElementById('expense-project-filter').value;
    let items = state.expenses || [];
    if (filter) {
        items = state.expenses.filter(e => e.project_id == filter);
    }
    const container = document.getElementById('expenses-list');
    if (!items.length) {
        container.innerHTML = '<div class="empty-state">暂无支出记录</div>';
        return;
    }
    container.innerHTML = items.map(e => {
        const project = state.projects.find(p => p.id === e.project_id);
        return `
            <div class="card">
                <div class="card-header">
                    <h3>${escapeHtml(e.category)}</h3>
                    <span class="tag">${formatMoney(e.amount)}</span>
                </div>
                <p><strong>项目:</strong> ${project ? escapeHtml(project.name) : '未知'}</p>
                <p><strong>日期:</strong> ${formatDate(e.date)}</p>
                ${e.approver ? `<p><strong>审批人:</strong> ${escapeHtml(e.approver)}</p>` : ''}
                <div class="actions">
                    <button class="btn-secondary" onclick="editExpense(${e.id})">编辑</button>
                    <button class="btn-danger" onclick="deleteExpense(${e.id})">删除</button>
                </div>
            </div>
        `;
    }).join('');

    renderBudgetSummary();
}

async function renderBudgetSummary() {
    const projectId = document.getElementById('expense-project-filter').value;
    const container = document.getElementById('budget-summary');
    if (!projectId) {
        container.innerHTML = '';
        return;
    }
    const summary = await apiCall(`/budget-summary?project_id=${projectId}`);
    const hasBudget = summary.execute_rate !== null;
    const rateClass = !hasBudget ? '' : (summary.execute_rate > 100 ? 'danger' : (summary.execute_rate > 80 ? 'warning' : 'positive'));
    const rateText = hasBudget ? summary.execute_rate.toFixed(2) + '%' : '预算未设置';
    const progressWidth = hasBudget ? Math.min(summary.execute_rate, 100) : 0;
    container.innerHTML = `
        <div class="budget-item">
            <div class="label">总预算</div>
            <div class="value">${formatMoney(summary.budget)}</div>
        </div>
        <div class="budget-item">
            <div class="label">已支出</div>
            <div class="value ${hasBudget && summary.spent > summary.budget ? 'danger' : ''}">${formatMoney(summary.spent)}</div>
        </div>
        <div class="budget-item">
            <div class="label">剩余</div>
            <div class="value ${hasBudget && summary.remaining < 0 ? 'danger' : 'positive'}">${formatMoney(summary.remaining)}</div>
        </div>
        <div class="budget-item">
            <div class="label">执行率</div>
            <div class="value ${rateClass}">${rateText}</div>
        </div>
        <div class="progress-bar">
            <div class="progress-fill" style="width: ${progressWidth}%;"></div>
        </div>
    `;
}

async function filterExpenses() {
    const projectId = document.getElementById('expense-project-filter').value;
    if (projectId) {
        state.expenses = await apiCall(`/expenses?project_id=${projectId}`);
    } else {
        await loadExpenses();
    }
    renderExpenses();
}

function openExpenseModal(exp = null) {
    state.currentEditing = exp;
    document.getElementById('expense-modal-title').textContent = exp ? '编辑支出' : '添加支出';
    document.getElementById('expense-id').value = exp ? exp.id : '';
    document.getElementById('expense-project').value = exp ? exp.project_id : (state.projects[0] ? state.projects[0].id : '');
    document.getElementById('expense-category').value = exp ? exp.category : '设备费';
    document.getElementById('expense-amount').value = exp ? exp.amount : '';
    document.getElementById('expense-date').value = exp ? exp.date : '';
    document.getElementById('expense-approver').value = exp ? exp.approver : '';
    openModal('expense-modal');
}

async function handleExpenseSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('expense-id').value;
    const data = {
        project_id: parseInt(document.getElementById('expense-project').value),
        category: document.getElementById('expense-category').value,
        amount: parseInt(document.getElementById('expense-amount').value) || 0,
        date: document.getElementById('expense-date').value,
        approver: document.getElementById('expense-approver').value
    };
    if (id) {
        await apiCall(`/expenses/${id}`, 'PUT', data);
    } else {
        await apiCall('/expenses', 'POST', data);
    }
    closeModal('expense-modal');
    await loadExpenses();
    renderExpenses();
}

function editExpense(id) {
    const exp = state.expenses.find(e => e.id === id);
    if (exp) {
        openExpenseModal(exp);
    }
}

async function deleteExpense(id) {
    if (!confirm('确定删除此支出记录？')) return;
    await apiCall(`/expenses/${id}`, 'DELETE');
    await loadExpenses();
    renderExpenses();
}

function openModal(id) {
    document.getElementById(id).classList.add('active');
}

function closeModal(id) {
    document.getElementById(id).classList.remove('active');
}

window.onclick = function(e) {
    if (e.target.classList.contains('modal')) {
        e.target.classList.remove('active');
    }
};

class ForceDirectedGraph {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.nodes = [];
        this.edges = [];
        this.width = 0;
        this.height = 0;
        this.dragging = null;
        this.hovered = null;
        this.animationId = null;
        this.init();
    }

    init() {
        this.resize();
        this.updateData();
        this.bindEvents();
        window.addEventListener('resize', () => this.resize());
    }

    resize() {
        const rect = this.canvas.parentElement.getBoundingClientRect();
        this.width = rect.width;
        this.height = rect.height;
        this.canvas.width = this.width * window.devicePixelRatio;
        this.canvas.height = this.height * window.devicePixelRatio;
        this.canvas.style.width = this.width + 'px';
        this.canvas.style.height = this.height + 'px';
        this.ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    }

    updateData() {
        this.nodes = state.literature.map((l, i) => ({
            id: l.id,
            label: l.title.length > 15 ? l.title.substring(0, 15) + '...' : l.title,
            x: Math.random() * this.width,
            y: Math.random() * this.height,
            vx: 0,
            vy: 0,
            radius: 25 + Math.random() * 10
        }));

        this.edges = state.citations.map(c => ({
            source: c.citing_paper_id,
            target: c.cited_paper_id
        }));

        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
        this.animate();
    }

    bindEvents() {
        this.canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
        this.canvas.addEventListener('mouseup', () => this.onMouseUp());
        this.canvas.addEventListener('mouseleave', () => this.onMouseUp());
    }

    getMousePos(e) {
        const rect = this.canvas.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
    }

    onMouseDown(e) {
        const pos = this.getMousePos(e);
        for (let i = this.nodes.length - 1; i >= 0; i--) {
            const node = this.nodes[i];
            const dx = pos.x - node.x;
            const dy = pos.y - node.y;
            if (dx * dx + dy * dy < node.radius * node.radius) {
                this.dragging = node;
                break;
            }
        }
    }

    onMouseMove(e) {
        const pos = this.getMousePos(e);
        this.hovered = null;
        for (let i = this.nodes.length - 1; i >= 0; i--) {
            const node = this.nodes[i];
            const dx = pos.x - node.x;
            const dy = pos.y - node.y;
            if (dx * dx + dy * dy < node.radius * node.radius) {
                this.hovered = node;
                this.canvas.style.cursor = 'pointer';
                break;
            }
        }
        if (!this.hovered) {
            this.canvas.style.cursor = 'default';
        }
        if (this.dragging) {
            this.dragging.x = pos.x;
            this.dragging.y = pos.y;
            this.dragging.vx = 0;
            this.dragging.vy = 0;
        }
    }

    onMouseUp() {
        this.dragging = null;
    }

    simulate() {
        const repulsion = 8000;
        const attraction = 0.01;
        const damping = 0.9;
        const centerForce = 0.001;
        const cellSize = 100;

        const cols = Math.ceil(this.width / cellSize);
        const rows = Math.ceil(this.height / cellSize);
        const grid = new Map();

        for (let i = 0; i < this.nodes.length; i++) {
            const node = this.nodes[i];
            const col = Math.floor(node.x / cellSize);
            const row = Math.floor(node.y / cellSize);
            const key = `${row},${col}`;
            if (!grid.has(key)) {
                grid.set(key, []);
            }
            grid.get(key).push({ node, index: i });
        }

        const getCell = (r, c) => {
            if (r < 0 || r >= rows || c < 0 || c >= cols) return [];
            return grid.get(`${r},${c}`) || [];
        };

        for (let i = 0; i < this.nodes.length; i++) {
            const node = this.nodes[i];
            if (node === this.dragging) continue;

            const col = Math.floor(node.x / cellSize);
            const row = Math.floor(node.y / cellSize);

            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    const cell = getCell(row + dr, col + dc);
                    for (const { node: other, index: j } of cell) {
                        if (i === j) continue;
                        const dx = node.x - other.x;
                        const dy = node.y - other.y;
                        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
                        const force = repulsion / (dist * dist);
                        node.vx += (dx / dist) * force;
                        node.vy += (dy / dist) * force;
                    }
                }
            }

            node.vx += (this.width / 2 - node.x) * centerForce;
            node.vy += (this.height / 2 - node.y) * centerForce;
        }

        this.edges.forEach(edge => {
            const source = this.nodes.find(n => n.id === edge.source);
            const target = this.nodes.find(n => n.id === edge.target);
            if (!source || !target) return;

            const dx = target.x - source.x;
            const dy = target.y - source.y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;
            const force = (dist - 150) * attraction;

            if (source !== this.dragging) {
                source.vx += (dx / dist) * force;
                source.vy += (dy / dist) * force;
            }
            if (target !== this.dragging) {
                target.vx -= (dx / dist) * force;
                target.vy -= (dy / dist) * force;
            }
        });

        this.nodes.forEach(node => {
            if (node !== this.dragging) {
                node.vx *= damping;
                node.vy *= damping;
                node.x += node.vx;
                node.y += node.vy;
            }

            node.x = Math.max(node.radius, Math.min(this.width - node.radius, node.x));
            node.y = Math.max(node.radius, Math.min(this.height - node.radius, node.y));
        });
    }

    draw() {
        this.ctx.clearRect(0, 0, this.width, this.height);

        this.ctx.strokeStyle = '#ccc';
        this.ctx.lineWidth = 1.5;
        this.edges.forEach(edge => {
            const source = this.nodes.find(n => n.id === edge.source);
            const target = this.nodes.find(n => n.id === edge.target);
            if (!source || !target) return;

            const angle = Math.atan2(target.y - source.y, target.x - source.x);
            const tx = target.x - Math.cos(angle) * target.radius;
            const ty = target.y - Math.sin(angle) * target.radius;
            const sx = source.x + Math.cos(angle) * source.radius;
            const sy = source.y + Math.sin(angle) * source.radius;

            this.ctx.beginPath();
            this.ctx.moveTo(sx, sy);
            this.ctx.lineTo(tx, ty);
            this.ctx.stroke();

            const arrowSize = 8;
            this.ctx.fillStyle = '#999';
            this.ctx.beginPath();
            this.ctx.moveTo(tx, ty);
            this.ctx.lineTo(tx - arrowSize * Math.cos(angle - Math.PI / 6), ty - arrowSize * Math.sin(angle - Math.PI / 6));
            this.ctx.lineTo(tx - arrowSize * Math.cos(angle + Math.PI / 6), ty - arrowSize * Math.sin(angle + Math.PI / 6));
            this.ctx.closePath();
            this.ctx.fill();
        });

        this.nodes.forEach(node => {
            const isHovered = node === this.hovered || node === this.dragging;

            const gradient = this.ctx.createRadialGradient(node.x, node.y, 0, node.x, node.y, node.radius + 10);
            gradient.addColorStop(0, 'rgba(102, 126, 234, 0.3)');
            gradient.addColorStop(1, 'transparent');
            this.ctx.fillStyle = gradient;
            this.ctx.beginPath();
            this.ctx.arc(node.x, node.y, node.radius + 10, 0, Math.PI * 2);
            this.ctx.fill();

            this.ctx.fillStyle = isHovered ? '#764ba2' : '#667eea';
            this.ctx.beginPath();
            this.ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
            this.ctx.fill();

            this.ctx.fillStyle = 'white';
            this.ctx.font = 'bold 11px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText(node.label, node.x, node.y);
        });
    }

    animate() {
        this.simulate();
        this.draw();
        this.animationId = requestAnimationFrame(() => this.animate());
    }
}

function initForceGraph() {
    const canvas = document.getElementById('citation-canvas');
    if (!canvas) return;
    if (!forceGraph) {
        forceGraph = new ForceDirectedGraph(canvas);
    } else {
        forceGraph.resize();
        forceGraph.updateData();
    }
}
