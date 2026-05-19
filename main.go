package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	_ "github.com/mattn/go-sqlite3"
)

type Project struct {
	ID            int    `json:"id"`
	Name          string `json:"name"`
	Leader        string `json:"leader"`
	StartDate     string `json:"start_date"`
	EndDate       string `json:"end_date"`
	Budget        int64  `json:"budget"`
	ResearchField string `json:"research_field"`
	Status        string `json:"status"`
	CreatedAt     string `json:"created_at"`
}

type Subtask struct {
	ID        int    `json:"id"`
	ProjectID int    `json:"project_id"`
	Name      string `json:"name"`
	Status    string `json:"status"`
	DueDate   string `json:"due_date"`
}

type Milestone struct {
	ID          int    `json:"id"`
	ProjectID   int    `json:"project_id"`
	Name        string `json:"name"`
	Description string `json:"description"`
	TargetDate  string `json:"target_date"`
	Completed   bool   `json:"completed"`
}

type Literature struct {
	ID         int    `json:"id"`
	DOI        string `json:"doi"`
	Title      string `json:"title"`
	Authors    string `json:"authors"`
	Journal    string `json:"journal"`
	Year       int    `json:"year"`
	Keywords   string `json:"keywords"`
	Abstract   string `json:"abstract"`
	PdfURL     string `json:"pdf_url"`
	CreatedAt  string `json:"created_at"`
}

type Citation struct {
	ID            int `json:"id"`
	CitingPaperID int `json:"citing_paper_id"`
	CitedPaperID  int `json:"cited_paper_id"`
}

type Note struct {
	ID           int    `json:"id"`
	LiteratureID int    `json:"literature_id"`
	Section      string `json:"section"`
	Highlight    string `json:"highlight"`
	Comment      string `json:"comment"`
	CreatedAt    string `json:"created_at"`
}

type Experiment struct {
	ID            int    `json:"id"`
	ProjectID     int    `json:"project_id"`
	Date          string `json:"date"`
	Description   string `json:"description"`
	Parameters    string `json:"parameters"`
	Results       string `json:"results"`
	ImageURL      string `json:"image_url"`
	LiteratureIDs string `json:"literature_ids"`
	Version       int    `json:"version"`
	VersionNum    int    `json:"version_num"`
	ParentID      *int   `json:"parent_id"`
	CreatedAt     string `json:"created_at"`
}

type Achievement struct {
	ID             int    `json:"id"`
	ProjectID      int    `json:"project_id"`
	Type           string `json:"type"`
	Title          string `json:"title"`
	Authors        string `json:"authors"`
	PublicationDate string `json:"publication_date"`
	Details        string `json:"details"`
	ExperimentIDs  string `json:"experiment_ids"`
	CreatedAt      string `json:"created_at"`
}

type Expense struct {
	ID         int    `json:"id"`
	ProjectID  int    `json:"project_id"`
	Category   string `json:"category"`
	Amount     int64  `json:"amount"`
	Date       string `json:"date"`
	Approver   string `json:"approver"`
	CreatedAt  string `json:"created_at"`
}

var db *sql.DB

func initDB() {
	var err error
	db, err = sql.Open("sqlite3", "./research.db")
	if err != nil {
		log.Fatal(err)
	}

	statements := []string{
		`CREATE TABLE IF NOT EXISTS projects (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT NOT NULL,
			leader TEXT NOT NULL,
			start_date TEXT,
			end_date TEXT,
			budget INTEGER DEFAULT 0,
			research_field TEXT,
			status TEXT DEFAULT '进行中',
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP
		)`,
		`CREATE TABLE IF NOT EXISTS subtasks (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			project_id INTEGER NOT NULL,
			name TEXT NOT NULL,
			status TEXT DEFAULT '待开始',
			due_date TEXT,
			FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
		)`,
		`CREATE TABLE IF NOT EXISTS milestones (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			project_id INTEGER NOT NULL,
			name TEXT NOT NULL,
			description TEXT,
			target_date TEXT,
			completed INTEGER DEFAULT 0,
			FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
		)`,
		`CREATE TABLE IF NOT EXISTS literature (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			doi TEXT UNIQUE,
			title TEXT NOT NULL,
			authors TEXT,
			journal TEXT,
			year INTEGER,
			keywords TEXT,
			abstract TEXT,
			pdf_url TEXT,
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP
		)`,
		`CREATE TABLE IF NOT EXISTS project_literature (
			project_id INTEGER NOT NULL,
			literature_id INTEGER NOT NULL,
			PRIMARY KEY (project_id, literature_id),
			FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
			FOREIGN KEY (literature_id) REFERENCES literature(id) ON DELETE CASCADE
		)`,
		`CREATE TABLE IF NOT EXISTS citations (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			citing_paper_id INTEGER NOT NULL,
			cited_paper_id INTEGER NOT NULL,
			UNIQUE(citing_paper_id, cited_paper_id),
			FOREIGN KEY (citing_paper_id) REFERENCES literature(id) ON DELETE CASCADE,
			FOREIGN KEY (cited_paper_id) REFERENCES literature(id) ON DELETE CASCADE
		)`,
		`CREATE TABLE IF NOT EXISTS notes (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			literature_id INTEGER NOT NULL,
			section TEXT,
			highlight TEXT,
			comment TEXT,
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
			FOREIGN KEY (literature_id) REFERENCES literature(id) ON DELETE CASCADE
		)`,
		`CREATE TABLE IF NOT EXISTS experiments (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			project_id INTEGER NOT NULL,
			date TEXT,
			description TEXT,
			parameters TEXT,
			results TEXT,
			image_url TEXT,
			literature_ids TEXT,
			version INTEGER DEFAULT 1,
			version_num INTEGER DEFAULT 1,
			parent_id INTEGER,
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
			FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
			FOREIGN KEY (parent_id) REFERENCES experiments(id) ON DELETE SET NULL
		)`,
		`CREATE TABLE IF NOT EXISTS achievements (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			project_id INTEGER NOT NULL,
			type TEXT,
			title TEXT NOT NULL,
			authors TEXT,
			publication_date TEXT,
			details TEXT,
			experiment_ids TEXT,
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
			FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
		)`,
		`CREATE TABLE IF NOT EXISTS expenses (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			project_id INTEGER NOT NULL,
			category TEXT,
			amount INTEGER DEFAULT 0,
			date TEXT,
			approver TEXT,
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
			FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
		)`,
	}

	for _, stmt := range statements {
		_, err = db.Exec(stmt)
		if err != nil {
			log.Fatal(err)
		}
	}

	_, err = db.Exec("ALTER TABLE experiments ADD COLUMN version_num INTEGER DEFAULT 1")
	if err != nil {
		_ = err
	}
	_, err = db.Exec("ALTER TABLE experiments ADD COLUMN parent_id INTEGER REFERENCES experiments(id) ON DELETE SET NULL")
	if err != nil {
		_ = err
	}
}

func sendJSON(w http.ResponseWriter, data interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Access-Control-Allow-Origin", "*")
	json.NewEncoder(w).Encode(data)
}

func sendError(w http.ResponseWriter, err string, code int) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(map[string]string{"error": err})
}

func getID(r *http.Request, key string) (int, error) {
	idStr := r.URL.Query().Get(key)
	if idStr == "" {
		idStr = filepath.Base(r.URL.Path)
	}
	return strconv.Atoi(idStr)
}

// Projects handlers
func handleProjects(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return
	}

	switch r.Method {
	case "GET":
		rows, err := db.Query("SELECT id, name, leader, start_date, end_date, budget, research_field, status, created_at FROM projects ORDER BY created_at DESC")
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		defer rows.Close()
		var projects []Project
		for rows.Next() {
			var p Project
			rows.Scan(&p.ID, &p.Name, &p.Leader, &p.StartDate, &p.EndDate, &p.Budget, &p.ResearchField, &p.Status, &p.CreatedAt)
			projects = append(projects, p)
		}
		sendJSON(w, projects)
	case "POST":
		var p Project
		json.NewDecoder(r.Body).Decode(&p)
		res, err := db.Exec(`INSERT INTO projects (name, leader, start_date, end_date, budget, research_field, status) VALUES (?, ?, ?, ?, ?, ?, ?)`,
			p.Name, p.Leader, p.StartDate, p.EndDate, p.Budget, p.ResearchField, p.Status)
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		id, _ := res.LastInsertId()
		p.ID = int(id)
		sendJSON(w, p)
	case "PUT":
		var p Project
		json.NewDecoder(r.Body).Decode(&p)
		id, err := getID(r, "id")
		if err != nil {
			sendError(w, "Invalid ID", 400)
			return
		}
		_, err = db.Exec(`UPDATE projects SET name=?, leader=?, start_date=?, end_date=?, budget=?, research_field=?, status=? WHERE id=?`,
			p.Name, p.Leader, p.StartDate, p.EndDate, p.Budget, p.ResearchField, p.Status, id)
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		p.ID = id
		sendJSON(w, p)
	case "DELETE":
		id, err := getID(r, "id")
		if err != nil {
			sendError(w, "Invalid ID", 400)
			return
		}
		db.Exec("DELETE FROM projects WHERE id=?", id)
		sendJSON(w, map[string]string{"status": "success"})
	}
}

// Subtasks handlers
func handleSubtasks(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return
	}

	switch r.Method {
	case "GET":
		projectID := r.URL.Query().Get("project_id")
		var rows *sql.Rows
		var err error
		if projectID != "" {
			rows, err = db.Query("SELECT id, project_id, name, status, due_date FROM subtasks WHERE project_id=?", projectID)
		} else {
			rows, err = db.Query("SELECT id, project_id, name, status, due_date FROM subtasks")
		}
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		defer rows.Close()
		var items []Subtask
		for rows.Next() {
			var s Subtask
			rows.Scan(&s.ID, &s.ProjectID, &s.Name, &s.Status, &s.DueDate)
			items = append(items, s)
		}
		sendJSON(w, items)
	case "POST":
		var s Subtask
		json.NewDecoder(r.Body).Decode(&s)
		res, err := db.Exec(`INSERT INTO subtasks (project_id, name, status, due_date) VALUES (?, ?, ?, ?)`,
			s.ProjectID, s.Name, s.Status, s.DueDate)
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		id, _ := res.LastInsertId()
		s.ID = int(id)
		sendJSON(w, s)
	case "PUT":
		var s Subtask
		json.NewDecoder(r.Body).Decode(&s)
		id, err := getID(r, "id")
		if err != nil {
			sendError(w, "Invalid ID", 400)
			return
		}
		_, err = db.Exec(`UPDATE subtasks SET name=?, status=?, due_date=? WHERE id=?`,
			s.Name, s.Status, s.DueDate, id)
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		s.ID = id
		sendJSON(w, s)
	case "DELETE":
		id, err := getID(r, "id")
		if err != nil {
			sendError(w, "Invalid ID", 400)
			return
		}
		db.Exec("DELETE FROM subtasks WHERE id=?", id)
		sendJSON(w, map[string]string{"status": "success"})
	}
}

// Milestones handlers
func handleMilestones(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return
	}

	switch r.Method {
	case "GET":
		projectID := r.URL.Query().Get("project_id")
		var rows *sql.Rows
		var err error
		if projectID != "" {
			rows, err = db.Query("SELECT id, project_id, name, description, target_date, completed FROM milestones WHERE project_id=?", projectID)
		} else {
			rows, err = db.Query("SELECT id, project_id, name, description, target_date, completed FROM milestones")
		}
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		defer rows.Close()
		var items []Milestone
		for rows.Next() {
			var m Milestone
			rows.Scan(&m.ID, &m.ProjectID, &m.Name, &m.Description, &m.TargetDate, &m.Completed)
			items = append(items, m)
		}
		sendJSON(w, items)
	case "POST":
		var m Milestone
		json.NewDecoder(r.Body).Decode(&m)
		res, err := db.Exec(`INSERT INTO milestones (project_id, name, description, target_date, completed) VALUES (?, ?, ?, ?, ?)`,
			m.ProjectID, m.Name, m.Description, m.TargetDate, m.Completed)
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		id, _ := res.LastInsertId()
		m.ID = int(id)
		sendJSON(w, m)
	case "PUT":
		var m Milestone
		json.NewDecoder(r.Body).Decode(&m)
		id, err := getID(r, "id")
		if err != nil {
			sendError(w, "Invalid ID", 400)
			return
		}
		_, err = db.Exec(`UPDATE milestones SET name=?, description=?, target_date=?, completed=? WHERE id=?`,
			m.Name, m.Description, m.TargetDate, m.Completed, id)
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		m.ID = id
		sendJSON(w, m)
	case "DELETE":
		id, err := getID(r, "id")
		if err != nil {
			sendError(w, "Invalid ID", 400)
			return
		}
		db.Exec("DELETE FROM milestones WHERE id=?", id)
		sendJSON(w, map[string]string{"status": "success"})
	}
}

// Literature handlers
func handleLiterature(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return
	}

	switch r.Method {
	case "GET":
		projectID := r.URL.Query().Get("project_id")
		var rows *sql.Rows
		var err error
		if projectID != "" {
			rows, err = db.Query(`SELECT l.id, l.doi, l.title, l.authors, l.journal, l.year, l.keywords, l.abstract, l.pdf_url, l.created_at 
				FROM literature l 
				INNER JOIN project_literature pl ON l.id = pl.literature_id 
				WHERE pl.project_id=? ORDER BY l.created_at DESC`, projectID)
		} else {
			rows, err = db.Query("SELECT id, doi, title, authors, journal, year, keywords, abstract, pdf_url, created_at FROM literature ORDER BY created_at DESC")
		}
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		defer rows.Close()
		var items []Literature
		for rows.Next() {
			var l Literature
			rows.Scan(&l.ID, &l.DOI, &l.Title, &l.Authors, &l.Journal, &l.Year, &l.Keywords, &l.Abstract, &l.PdfURL, &l.CreatedAt)
			items = append(items, l)
		}
		sendJSON(w, items)
	case "POST":
		var l Literature
		json.NewDecoder(r.Body).Decode(&l)
		res, err := db.Exec(`INSERT INTO literature (doi, title, authors, journal, year, keywords, abstract, pdf_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
			l.DOI, l.Title, l.Authors, l.Journal, l.Year, l.Keywords, l.Abstract, l.PdfURL)
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		id, _ := res.LastInsertId()
		l.ID = int(id)
		sendJSON(w, l)
	case "PUT":
		var l Literature
		json.NewDecoder(r.Body).Decode(&l)
		id, err := getID(r, "id")
		if err != nil {
			sendError(w, "Invalid ID", 400)
			return
		}
		_, err = db.Exec(`UPDATE literature SET doi=?, title=?, authors=?, journal=?, year=?, keywords=?, abstract=?, pdf_url=? WHERE id=?`,
			l.DOI, l.Title, l.Authors, l.Journal, l.Year, l.Keywords, l.Abstract, l.PdfURL, id)
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		l.ID = id
		sendJSON(w, l)
	case "DELETE":
		id, err := getID(r, "id")
		if err != nil {
			sendError(w, "Invalid ID", 400)
			return
		}
		db.Exec("DELETE FROM literature WHERE id=?", id)
		sendJSON(w, map[string]string{"status": "success"})
	}
}

// Project-Literature association
func handleProjectLiterature(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "POST, DELETE, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return
	}

	var data struct {
		ProjectID    int `json:"project_id"`
		LiteratureID int `json:"literature_id"`
	}
	json.NewDecoder(r.Body).Decode(&data)

	if r.Method == "POST" {
		_, err := db.Exec("INSERT OR IGNORE INTO project_literature (project_id, literature_id) VALUES (?, ?)", data.ProjectID, data.LiteratureID)
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		sendJSON(w, map[string]string{"status": "success"})
	} else if r.Method == "DELETE" {
		db.Exec("DELETE FROM project_literature WHERE project_id=? AND literature_id=?", data.ProjectID, data.LiteratureID)
		sendJSON(w, map[string]string{"status": "success"})
	}
}

// Citations handlers
func handleCitations(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return
	}

	switch r.Method {
	case "GET":
		rows, err := db.Query("SELECT id, citing_paper_id, cited_paper_id FROM citations")
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		defer rows.Close()
		var items []Citation
		for rows.Next() {
			var c Citation
			rows.Scan(&c.ID, &c.CitingPaperID, &c.CitedPaperID)
			items = append(items, c)
		}
		sendJSON(w, items)
	case "POST":
		var c Citation
		json.NewDecoder(r.Body).Decode(&c)
		if c.CitingPaperID == c.CitedPaperID {
			sendError(w, "不能自引用", 400)
			return
		}
		res, err := db.Exec(`INSERT OR IGNORE INTO citations (citing_paper_id, cited_paper_id) VALUES (?, ?)`,
			c.CitingPaperID, c.CitedPaperID)
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		id, _ := res.LastInsertId()
		c.ID = int(id)
		sendJSON(w, c)
	case "DELETE":
		id, err := getID(r, "id")
		if err != nil {
			sendError(w, "Invalid ID", 400)
			return
		}
		db.Exec("DELETE FROM citations WHERE id=?", id)
		sendJSON(w, map[string]string{"status": "success"})
	}
}

// Notes handlers
func handleNotes(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return
	}

	switch r.Method {
	case "GET":
		litID := r.URL.Query().Get("literature_id")
		var rows *sql.Rows
		var err error
		if litID != "" {
			rows, err = db.Query("SELECT id, literature_id, section, highlight, comment, created_at FROM notes WHERE literature_id=? ORDER BY created_at DESC", litID)
		} else {
			rows, err = db.Query("SELECT id, literature_id, section, highlight, comment, created_at FROM notes ORDER BY created_at DESC")
		}
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		defer rows.Close()
		var items []Note
		for rows.Next() {
			var n Note
			rows.Scan(&n.ID, &n.LiteratureID, &n.Section, &n.Highlight, &n.Comment, &n.CreatedAt)
			items = append(items, n)
		}
		sendJSON(w, items)
	case "POST":
		var n Note
		json.NewDecoder(r.Body).Decode(&n)
		res, err := db.Exec(`INSERT INTO notes (literature_id, section, highlight, comment) VALUES (?, ?, ?, ?)`,
			n.LiteratureID, n.Section, n.Highlight, n.Comment)
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		id, _ := res.LastInsertId()
		n.ID = int(id)
		n.CreatedAt = time.Now().Format("2006-01-02 15:04:05")
		sendJSON(w, n)
	case "PUT":
		var n Note
		json.NewDecoder(r.Body).Decode(&n)
		id, err := getID(r, "id")
		if err != nil {
			sendError(w, "Invalid ID", 400)
			return
		}
		_, err = db.Exec(`UPDATE notes SET section=?, highlight=?, comment=? WHERE id=?`,
			n.Section, n.Highlight, n.Comment, id)
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		n.ID = id
		sendJSON(w, n)
	case "DELETE":
		id, err := getID(r, "id")
		if err != nil {
			sendError(w, "Invalid ID", 400)
			return
		}
		db.Exec("DELETE FROM notes WHERE id=?", id)
		sendJSON(w, map[string]string{"status": "success"})
	}
}

// Experiments handlers
func handleExperiments(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return
	}

	path := r.URL.Path
	if strings.Contains(path, "/history") {
		handleExperimentHistory(w, r)
		return
	}

	switch r.Method {
	case "GET":
		projectID := r.URL.Query().Get("project_id")
		var rows *sql.Rows
		var err error
		query := `
			SELECT e.id, e.project_id, e.date, e.description, e.parameters, e.results, 
			       e.image_url, e.literature_ids, e.version, e.version_num, e.parent_id, e.created_at
			FROM experiments e
			INNER JOIN (
				SELECT description, MAX(version_num) as max_ver
				FROM experiments
				%s
				GROUP BY description
			) m ON e.description = m.description AND e.version_num = m.max_ver
			ORDER BY e.date DESC, e.version_num DESC
		`
		whereClause := ""
		args := []interface{}{}
		if projectID != "" {
			whereClause = "WHERE project_id = ?"
			args = append(args, projectID)
		}
		query = fmt.Sprintf(query, whereClause)
		rows, err = db.Query(query, args...)
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		defer rows.Close()
		var items []Experiment
		for rows.Next() {
			var e Experiment
			var parentID sql.NullInt64
			rows.Scan(&e.ID, &e.ProjectID, &e.Date, &e.Description, &e.Parameters, &e.Results,
				&e.ImageURL, &e.LiteratureIDs, &e.Version, &e.VersionNum, &parentID, &e.CreatedAt)
			if parentID.Valid {
				pid := int(parentID.Int64)
				e.ParentID = &pid
			} else {
				e.ParentID = nil
			}
			items = append(items, e)
		}
		sendJSON(w, items)
	case "POST":
		var e Experiment
		json.NewDecoder(r.Body).Decode(&e)
		if e.Version == 0 {
			e.Version = 1
		}
		e.VersionNum = 1
		e.ParentID = nil
		res, err := db.Exec(`INSERT INTO experiments (project_id, date, description, parameters, results, image_url, literature_ids, version, version_num, parent_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			e.ProjectID, e.Date, e.Description, e.Parameters, e.Results, e.ImageURL, e.LiteratureIDs, e.Version, e.VersionNum, nil)
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		id, _ := res.LastInsertId()
		e.ID = int(id)
		sendJSON(w, e)
	case "PUT":
		var e Experiment
		json.NewDecoder(r.Body).Decode(&e)
		parentID, err := getID(r, "id")
		if err != nil {
			sendError(w, "Invalid ID", 400)
			return
		}
		var parentDesc string
		var parentProjectID int
		err = db.QueryRow("SELECT description, project_id FROM experiments WHERE id=?", parentID).Scan(&parentDesc, &parentProjectID)
		if err != nil {
			sendError(w, "Parent experiment not found", 404)
			return
		}
		if e.Description == "" {
			e.Description = parentDesc
		}
		if e.ProjectID == 0 {
			e.ProjectID = parentProjectID
		}
		var maxVersionNum int
		db.QueryRow("SELECT COALESCE(MAX(version_num), 0) FROM experiments WHERE description=?", e.Description).Scan(&maxVersionNum)
		e.VersionNum = maxVersionNum + 1
		e.ParentID = &parentID
		res, err := db.Exec(`INSERT INTO experiments (project_id, date, description, parameters, results, image_url, literature_ids, version, version_num, parent_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			e.ProjectID, e.Date, e.Description, e.Parameters, e.Results, e.ImageURL, e.LiteratureIDs, e.Version, e.VersionNum, parentID)
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		newID, _ := res.LastInsertId()
		e.ID = int(newID)
		sendJSON(w, e)
	case "DELETE":
		id, err := getID(r, "id")
		if err != nil {
			sendError(w, "Invalid ID", 400)
			return
		}
		db.Exec("DELETE FROM experiments WHERE id=?", id)
		sendJSON(w, map[string]string{"status": "success"})
	}
}

func handleExperimentHistory(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return
	}

	if r.Method != "GET" {
		sendError(w, "Method not allowed", 405)
		return
	}

	path := r.URL.Path
	parts := strings.Split(path, "/")
	idStr := parts[len(parts)-2]
	id, err := strconv.Atoi(idStr)
	if err != nil {
		sendError(w, "Invalid ID", 400)
		return
	}

	var description string
	err = db.QueryRow("SELECT description FROM experiments WHERE id=?", id).Scan(&description)
	if err != nil {
		sendError(w, "Experiment not found", 404)
		return
	}

	rows, err := db.Query(`
		SELECT id, project_id, date, description, parameters, results, image_url, 
		       literature_ids, version, version_num, parent_id, created_at
		FROM experiments 
		WHERE description=? 
		ORDER BY version_num ASC
	`, description)
	if err != nil {
		sendError(w, err.Error(), 500)
		return
	}
	defer rows.Close()

	var items []Experiment
	for rows.Next() {
		var e Experiment
		var parentID sql.NullInt64
		rows.Scan(&e.ID, &e.ProjectID, &e.Date, &e.Description, &e.Parameters, &e.Results,
			&e.ImageURL, &e.LiteratureIDs, &e.Version, &e.VersionNum, &parentID, &e.CreatedAt)
		if parentID.Valid {
			pid := int(parentID.Int64)
			e.ParentID = &pid
		} else {
			e.ParentID = nil
		}
		items = append(items, e)
	}
	sendJSON(w, items)
}

// Achievements handlers
func handleAchievements(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return
	}

	switch r.Method {
	case "GET":
		projectID := r.URL.Query().Get("project_id")
		var rows *sql.Rows
		var err error
		if projectID != "" {
			rows, err = db.Query("SELECT id, project_id, type, title, authors, publication_date, details, experiment_ids, created_at FROM achievements WHERE project_id=? ORDER BY created_at DESC", projectID)
		} else {
			rows, err = db.Query("SELECT id, project_id, type, title, authors, publication_date, details, experiment_ids, created_at FROM achievements ORDER BY created_at DESC")
		}
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		defer rows.Close()
		var items []Achievement
		for rows.Next() {
			var a Achievement
			rows.Scan(&a.ID, &a.ProjectID, &a.Type, &a.Title, &a.Authors, &a.PublicationDate, &a.Details, &a.ExperimentIDs, &a.CreatedAt)
			items = append(items, a)
		}
		sendJSON(w, items)
	case "POST":
		var a Achievement
		json.NewDecoder(r.Body).Decode(&a)
		res, err := db.Exec(`INSERT INTO achievements (project_id, type, title, authors, publication_date, details, experiment_ids) VALUES (?, ?, ?, ?, ?, ?, ?)`,
			a.ProjectID, a.Type, a.Title, a.Authors, a.PublicationDate, a.Details, a.ExperimentIDs)
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		id, _ := res.LastInsertId()
		a.ID = int(id)
		sendJSON(w, a)
	case "PUT":
		var a Achievement
		json.NewDecoder(r.Body).Decode(&a)
		id, err := getID(r, "id")
		if err != nil {
			sendError(w, "Invalid ID", 400)
			return
		}
		_, err = db.Exec(`UPDATE achievements SET type=?, title=?, authors=?, publication_date=?, details=?, experiment_ids=? WHERE id=?`,
			a.Type, a.Title, a.Authors, a.PublicationDate, a.Details, a.ExperimentIDs, id)
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		a.ID = id
		sendJSON(w, a)
	case "DELETE":
		id, err := getID(r, "id")
		if err != nil {
			sendError(w, "Invalid ID", 400)
			return
		}
		db.Exec("DELETE FROM achievements WHERE id=?", id)
		sendJSON(w, map[string]string{"status": "success"})
	}
}

// Expenses handlers
func handleExpenses(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return
	}

	switch r.Method {
	case "GET":
		projectID := r.URL.Query().Get("project_id")
		var rows *sql.Rows
		var err error
		if projectID != "" {
			rows, err = db.Query("SELECT id, project_id, category, amount, date, approver, created_at FROM expenses WHERE project_id=? ORDER BY date DESC", projectID)
		} else {
			rows, err = db.Query("SELECT id, project_id, category, amount, date, approver, created_at FROM expenses ORDER BY date DESC")
		}
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		defer rows.Close()
		var items []Expense
		for rows.Next() {
			var e Expense
			rows.Scan(&e.ID, &e.ProjectID, &e.Category, &e.Amount, &e.Date, &e.Approver, &e.CreatedAt)
			items = append(items, e)
		}
		sendJSON(w, items)
	case "POST":
		var e Expense
		json.NewDecoder(r.Body).Decode(&e)
		res, err := db.Exec(`INSERT INTO expenses (project_id, category, amount, date, approver) VALUES (?, ?, ?, ?, ?)`,
			e.ProjectID, e.Category, e.Amount, e.Date, e.Approver)
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		id, _ := res.LastInsertId()
		e.ID = int(id)
		sendJSON(w, e)
	case "PUT":
		var e Expense
		json.NewDecoder(r.Body).Decode(&e)
		id, err := getID(r, "id")
		if err != nil {
			sendError(w, "Invalid ID", 400)
			return
		}
		_, err = db.Exec(`UPDATE expenses SET category=?, amount=?, date=?, approver=? WHERE id=?`,
			e.Category, e.Amount, e.Date, e.Approver, id)
		if err != nil {
			sendError(w, err.Error(), 500)
			return
		}
		e.ID = id
		sendJSON(w, e)
	case "DELETE":
		id, err := getID(r, "id")
		if err != nil {
			sendError(w, "Invalid ID", 400)
			return
		}
		db.Exec("DELETE FROM expenses WHERE id=?", id)
		sendJSON(w, map[string]string{"status": "success"})
	}
}

// Budget summary
func handleBudgetSummary(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	if r.Method == "OPTIONS" {
		w.WriteHeader(http.StatusOK)
		return
	}

	projectID := r.URL.Query().Get("project_id")
	if projectID == "" {
		sendError(w, "缺少project_id", 400)
		return
	}

	var budget int64
	db.QueryRow("SELECT budget FROM projects WHERE id=?", projectID).Scan(&budget)

	var spent int64
	db.QueryRow("SELECT COALESCE(SUM(amount), 0) FROM expenses WHERE project_id=?", projectID).Scan(&spent)

	result := map[string]interface{}{
		"budget":    budget,
		"spent":     spent,
		"remaining": budget - spent,
	}

	if budget == 0 {
		result["execute_rate"] = nil
	} else {
		result["execute_rate"] = float64(spent) / float64(budget) * 100
	}

	sendJSON(w, result)
}

func main() {
	initDB()
	defer db.Close()

	fs := http.FileServer(http.Dir("./static"))
	http.Handle("/", fs)

	http.HandleFunc("/api/projects", handleProjects)
	http.HandleFunc("/api/projects/", handleProjects)
	http.HandleFunc("/api/subtasks", handleSubtasks)
	http.HandleFunc("/api/subtasks/", handleSubtasks)
	http.HandleFunc("/api/milestones", handleMilestones)
	http.HandleFunc("/api/milestones/", handleMilestones)
	http.HandleFunc("/api/literature", handleLiterature)
	http.HandleFunc("/api/literature/", handleLiterature)
	http.HandleFunc("/api/project-literature", handleProjectLiterature)
	http.HandleFunc("/api/citations", handleCitations)
	http.HandleFunc("/api/citations/", handleCitations)
	http.HandleFunc("/api/notes", handleNotes)
	http.HandleFunc("/api/notes/", handleNotes)
	http.HandleFunc("/api/experiments", handleExperiments)
	http.HandleFunc("/api/experiments/", handleExperiments)
	http.HandleFunc("/api/achievements", handleAchievements)
	http.HandleFunc("/api/achievements/", handleAchievements)
	http.HandleFunc("/api/expenses", handleExpenses)
	http.HandleFunc("/api/expenses/", handleExpenses)
	http.HandleFunc("/api/budget-summary", handleBudgetSummary)

	fmt.Println("服务器启动: http://localhost:8080")
	log.Fatal(http.ListenAndServe(":8080", nil))
}
