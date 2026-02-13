async function runQuery() {
  const response = await fetch('http://localhost:4000/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query: `
        query {
          authors {
            id
            name
            books {
              title
            }
          }
        }
      `,
    }),
  })

  const result = await response.json()
  console.log(JSON.stringify(result, null, 2))
}

// Wait for server to be ready (naive approach for this script)
setTimeout(runQuery, 5000)
