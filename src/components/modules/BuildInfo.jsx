import React from 'react'

// Values are injected at build time, see "define" in vite.config.js
const version = import.meta.env.VITE_APP_VERSION
const buildTime = import.meta.env.VITE_BUILD_TIME
const commit = import.meta.env.VITE_COMMIT

const REPO_URL = 'https://github.com/maHu5/sapone'

function BuildInfo() {
    const date = new Date(buildTime)
    const formatted = date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

    return (
        <footer className="build-info" title={`Built ${buildTime}`}>
            <span>v{version}</span>
            {' · '}
            {commit === 'dev' ? (
                <span>dev build</span>
            ) : (
                <a href={`${REPO_URL}/commit/${commit}`} target="_blank" rel="noreferrer">
                    {commit}
                </a>
            )}
            {' · '}
            <time dateTime={buildTime}>{formatted}</time>
        </footer>
    )
}

export default BuildInfo
