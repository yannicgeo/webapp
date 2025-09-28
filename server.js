const { serve } = require('@hono/node-server')
const { Hono } = require('hono')
const { cors } = require('hono/cors')

const app = new Hono()
const POSTGREST_URL = process.env.POSTGREST_URL || 'http://localhost:3001'

// Enable CORS
app.use('/api/*', cors())

// API Endpoints
app.get('/api/test-connection', async (c) => {
  try {
    const response = await fetch(`${POSTGREST_URL}/`, {
      headers: { 'Accept': 'application/json' }
    })
    
    if (response.ok) {
      const data = await response.json()
      return c.json({ 
        status: 'connected', 
        message: 'PostgREST connection successful',
        postgrestUrl: POSTGREST_URL
      })
    } else {
      throw new Error(`PostgREST responded with ${response.status}`)
    }
  } catch (error) {
    return c.json({ 
      status: 'failed',
      error: error.message 
    }, 500)
  }
})

app.get('/api/functions', async (c) => {
  try {
    const response = await fetch(`${POSTGREST_URL}/rpc/get_custom_functions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({})
    })

    if (response.ok) {
      const functions = await response.json()
      return c.json({ 
        functions: functions || [],
        source: 'postgrest'
      })
    } else {
      throw new Error(`Failed to fetch functions: ${response.status}`)
    }
  } catch (error) {
    return c.json({ 
      functions: [],
      source: 'error',
      error: error.message
    })
  }
})

app.post('/api/execute', async (c) => {
  try {
    const { functionName, params } = await c.req.json()
    
    const response = await fetch(`${POSTGREST_URL}/rpc/${functionName}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(params)
    })

    if (response.ok) {
      const result = await response.json()
      return c.json({ 
        success: true,
        result: result,
        executedFunction: functionName
      })
    } else {
      const errorText = await response.text()
      throw new Error(`PostgREST error ${response.status}: ${errorText}`)
    }
  } catch (error) {
    return c.json({ 
      success: false,
      error: error.message
    }, 500)
  }
})

// Single page with embedded CSS and JavaScript
app.get('/', (c) => {
  return c.html(`<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>PostgreSQL Function Manager</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
    <script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
</head>
<body class="bg-gray-100 min-h-screen">
    <div class="container mx-auto px-4 py-8">
        <header class="mb-8">
            <h1 class="text-4xl font-bold text-gray-800 mb-2">
                <i class="fas fa-database mr-3 text-blue-600"></i>
                PostgreSQL Function Manager
            </h1>
            <p class="text-gray-600">Manage PostgreSQL functions with PostgREST integration</p>
        </header>

        <div id="connection-status" class="mb-6">
            <div class="bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded">
                <i class="fas fa-spinner fa-spin mr-2"></i>
                Checking PostgREST connection...
            </div>
        </div>

        <nav class="mb-8">
            <div class="border-b border-gray-200">
                <ul class="flex space-x-8">
                    <li>
                        <button id="nav-functions" class="nav-tab py-2 px-1 border-b-2 border-blue-500 text-blue-600 font-medium">
                            <i class="fas fa-list mr-2"></i>Functions
                        </button>
                    </li>
                    <li>
                        <button id="nav-execute" class="nav-tab py-2 px-1 border-b-2 border-transparent text-gray-500 hover:text-gray-700">
                            <i class="fas fa-play mr-2"></i>Execute
                        </button>
                    </li>
                </ul>
            </div>
        </nav>

        <div id="tab-functions" class="tab-content">
            <div class="bg-white rounded-lg shadow-md p-6">
                <h2 class="text-2xl font-semibold mb-4">
                    <i class="fas fa-list mr-2 text-blue-600"></i>
                    Available Functions
                </h2>
                <div id="functions-list">
                    <div class="text-center py-8">
                        <i class="fas fa-spinner fa-spin text-2xl text-gray-400 mb-2"></i>
                        <p class="text-gray-500">Loading functions...</p>
                    </div>
                </div>
            </div>
        </div>

        <div id="tab-execute" class="tab-content hidden">
            <div class="bg-white rounded-lg shadow-md p-6">
                <h2 class="text-2xl font-semibold mb-4">
                    <i class="fas fa-play mr-2 text-purple-600"></i>
                    Execute Function
                </h2>
                <form id="execute-form">
                    <div class="mb-4">
                        <label class="block text-sm font-medium text-gray-700 mb-2">Function Name</label>
                        <select id="function-select" class="w-full px-3 py-2 border border-gray-300 rounded-md">
                            <option value="">Select a function...</option>
                        </select>
                    </div>
                    <div class="mb-4">
                        <label class="block text-sm font-medium text-gray-700 mb-2">Parameters (JSON)</label>
                        <textarea id="params-input" rows="4" class="w-full px-3 py-2 border border-gray-300 rounded-md font-mono text-sm" placeholder='{"data_values": [1,2,3,4,5]}'></textarea>
                        <div id="param-hint" class="mt-2 text-sm text-gray-600"></div>
                    </div>
                    <button type="submit" class="bg-purple-600 text-white px-6 py-2 rounded-md hover:bg-purple-700">
                        <i class="fas fa-play mr-2"></i>Execute Function
                    </button>
                </form>
                <div id="result-section" class="mt-6 hidden">
                    <h3 class="text-lg font-semibold mb-2">Result:</h3>
                    <div class="bg-gray-900 rounded p-4 overflow-auto max-h-96">
                        <pre id="result-content" class="text-green-400 text-sm whitespace-pre-wrap"></pre>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <script>
        let functions = [];
        
        // Initialize app
        document.addEventListener('DOMContentLoaded', async function() {
            console.log('App starting...');
            setupEventListeners();
            await checkConnection();
            await loadFunctions();
        });
        
        function setupEventListeners() {
            // Tab navigation
            document.querySelectorAll('.nav-tab').forEach(tab => {
                tab.addEventListener('click', function() {
                    const tabId = this.id.replace('nav-', '');
                    switchTab(tabId);
                });
            });
            
            // Execute form
            document.getElementById('execute-form').addEventListener('submit', handleExecute);
            
            // Function selection
            document.getElementById('function-select').addEventListener('change', updateParameterHint);
        }
        
        function switchTab(tabId) {
            // Update nav
            document.querySelectorAll('.nav-tab').forEach(tab => {
                tab.classList.remove('border-blue-500', 'text-blue-600');
                tab.classList.add('border-transparent', 'text-gray-500');
            });
            
            document.getElementById('nav-' + tabId).classList.remove('border-transparent', 'text-gray-500');
            document.getElementById('nav-' + tabId).classList.add('border-blue-500', 'text-blue-600');
            
            // Update content
            document.querySelectorAll('.tab-content').forEach(content => {
                content.classList.add('hidden');
            });
            document.getElementById('tab-' + tabId).classList.remove('hidden');
        }
        
        async function checkConnection() {
            const statusDiv = document.getElementById('connection-status');
            
            try {
                const response = await axios.get('/api/test-connection');
                
                if (response.data.status === 'connected') {
                    statusDiv.innerHTML = \`
                        <div class="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded">
                            <i class="fas fa-check-circle mr-2"></i>
                            PostgREST connection successful!
                        </div>
                    \`;
                } else {
                    throw new Error('Connection failed');
                }
            } catch (error) {
                statusDiv.innerHTML = \`
                    <div class="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
                        <i class="fas fa-exclamation-circle mr-2"></i>
                        Connection failed: \${error.message}
                    </div>
                \`;
            }
        }
        
        async function loadFunctions() {
            const listContainer = document.getElementById('functions-list');
            const selectElement = document.getElementById('function-select');
            
            try {
                const response = await axios.get('/api/functions');
                functions = response.data.functions || [];
                
                if (functions.length === 0) {
                    listContainer.innerHTML = \`
                        <div class="text-center py-8">
                            <i class="fas fa-database text-4xl text-gray-400 mb-4"></i>
                            <p class="text-gray-500 text-lg">No functions found</p>
                        </div>
                    \`;
                } else {
                    listContainer.innerHTML = \`
                        <div class="space-y-4">
                            \${functions.map(func => \`
                                <div class="border border-gray-200 rounded-lg p-4">
                                    <h3 class="text-lg font-semibold text-gray-800">
                                        <i class="fas fa-function text-blue-600 mr-2"></i>
                                        \${func.name}
                                    </h3>
                                    <p class="text-gray-600 text-sm mt-1">\${func.description || 'No description'}</p>
                                    <button onclick="executeFunction('\${func.name}')" 
                                            class="bg-purple-600 text-white px-3 py-1 rounded text-sm hover:bg-purple-700 mt-2">
                                        <i class="fas fa-play mr-1"></i>Execute
                                    </button>
                                </div>
                            \`).join('')}
                        </div>
                    \`;
                }
                
                // Update select dropdown
                selectElement.innerHTML = '<option value="">Select a function...</option>';
                functions.forEach(func => {
                    const option = document.createElement('option');
                    option.value = func.name;
                    option.textContent = func.name;
                    selectElement.appendChild(option);
                });
                
            } catch (error) {
                listContainer.innerHTML = \`
                    <div class="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
                        <i class="fas fa-exclamation-triangle mr-2"></i>
                        Failed to load functions: \${error.message}
                    </div>
                \`;
            }
        }
        
        function updateParameterHint() {
            const functionName = document.getElementById('function-select').value;
            const hintDiv = document.getElementById('param-hint');
            const paramsInput = document.getElementById('params-input');
            
            let hint = '';
            let placeholder = '{}';
            
            switch (functionName) {
                case 'hello_world':
                    hint = '<strong>No parameters needed:</strong> <code>{}</code>';
                    placeholder = '{}';
                    break;
                case 'basic_statistics':
                    hint = '<strong>Required:</strong> <code>{"data_values": [1,2,3,4,5]}</code>';
                    placeholder = '{"data_values": [1,2,3,4,5,6,7,8,9,10]}';
                    break;
                case 'linear_regression':
                    hint = '<strong>Required:</strong> <code>{"x_values": [1,2,3,4,5], "y_values": [2,4,6,8,10]}</code>';
                    placeholder = '{"x_values": [1,2,3,4,5], "y_values": [2,4,6,8,10]}';
                    break;
                default:
                    hint = 'Enter parameters as JSON object';
            }
            
            hintDiv.innerHTML = hint;
            paramsInput.placeholder = placeholder;
        }
        
        async function handleExecute(event) {
            event.preventDefault();
            
            const functionName = document.getElementById('function-select').value;
            const paramsText = document.getElementById('params-input').value || '{}';
            
            if (!functionName) {
                alert('Please select a function');
                return;
            }
            
            let params = {};
            try {
                params = JSON.parse(paramsText);
            } catch (error) {
                alert('Invalid JSON in parameters');
                return;
            }
            
            try {
                const response = await axios.post('/api/execute', {
                    functionName: functionName,
                    params: params
                });
                
                const resultSection = document.getElementById('result-section');
                const resultContent = document.getElementById('result-content');
                
                resultContent.textContent = JSON.stringify(response.data, null, 2);
                resultSection.classList.remove('hidden');
                
                alert('Function executed successfully!');
            } catch (error) {
                alert('Execution failed: ' + error.message);
            }
        }
        
        function executeFunction(functionName) {
            switchTab('execute');
            document.getElementById('function-select').value = functionName;
            updateParameterHint();
        }
        
        // Make executeFunction globally available
        window.executeFunction = executeFunction;
    </script>
</body>
</html>`)
})

const port = 3000
serve({ fetch: app.fetch, port }, () => {
  console.log('PostgreSQL Function Manager running on http://localhost:3000')
  console.log('PostgREST URL:', POSTGREST_URL)
})