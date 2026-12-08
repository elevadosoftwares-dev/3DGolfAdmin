/**
 * API data shapes, taken from the example responses in the backend's Postman collection.
 * All timestamps are UTC ISO strings.
 * @module api/types
 */

/** Built-in (`admin`, `instructor`, `student`) or custom role key, e.g. `finance_team`. @typedef {string} RoleName */
/** @typedef {'pending' | 'active' | 'inactive'} UserStatus */

/**
 * @typedef {object} User
 * @property {string} id
 * @property {string} email
 * @property {string} firstName
 * @property {string} lastName
 * @property {string | null} phone
 * @property {string | null} avatarUrl
 * @property {RoleName} role
 * @property {string} [roleLabel] display name of the role
 * @property {UserStatus} status
 * @property {boolean} emailVerified
 * @property {string | null} lastLoginAt
 * @property {string} createdAt
 * @property {string} updatedAt
 * @property {string | null} [anonymisedAt] account closed on request (personal details removed)
 * @property {boolean} [limitedToAssignedCourses] staff whose role only sees their assigned courses
 */

/**
 * @typedef {object} Preferences
 * @property {string} languageCode
 * @property {string} timezone IANA time zone, e.g. `Europe/London`
 * @property {boolean} captionsEnabled
 * @property {boolean} emailCourseUpdates
 * @property {boolean} emailAssessmentReminders
 * @property {boolean} emailCertificationNotices
 */

/**
 * The logged-in user, from `GET /api/admin/me`.
 * @typedef {User & { permissions: string[], preferences: Preferences }} Me
 */

/**
 * @typedef {object} LoginResponse
 * @property {string} accessToken
 * @property {string} refreshToken
 * @property {number} expiresIn seconds
 * @property {User} user
 */

/**
 * @typedef {object} RefreshResponse
 * @property {string} accessToken
 * @property {string} refreshToken
 * @property {number} expiresIn
 */

/**
 * @typedef {object} Pagination
 * @property {number} page
 * @property {number} pageSize
 * @property {number} total
 * @property {number} totalPages
 */

/**
 * @template T
 * @typedef {object} Paginated
 * @property {T[]} data
 * @property {Pagination} pagination
 */

/**
 * @typedef {object} Session
 * @property {string} id
 * @property {string | null} userAgent
 * @property {string | null} ipAddress
 * @property {string} createdAt
 * @property {string} lastUsedAt
 * @property {string} expiresAt
 * @property {boolean} current
 */

/**
 * @typedef {object} Role
 * @property {number} id
 * @property {RoleName} name fixed key
 * @property {string} label display name
 * @property {string | null} description
 * @property {boolean} isSystem built-in roles can't be deleted
 * @property {boolean} fullAccess the admin role: always everything
 * @property {'admin' | 'app'} portal students use the app; every other role the admin panel
 * @property {boolean} permissionsEditable
 * @property {'all' | 'assigned'} courseScope assigned: only courses the person is assigned to
 * @property {boolean} deletable
 * @property {string[]} permissions
 * @property {number} userCount
 * @property {number} activeUserCount
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/**
 * @typedef {object} AccessCatalog
 * @property {import('@/lib/access').AccessArea[]} areas
 * @property {Record<string, string[]>} implies permissions each permission needs
 */

/**
 * @typedef {object} Permission
 * @property {string} key e.g. `users.read`
 * @property {string} description
 */

/**
 * @typedef {object} AuditActor
 * @property {string} id
 * @property {string} email
 * @property {string} name
 * @property {RoleName} role
 */

/**
 * @typedef {object} AuditLog
 * @property {number} id
 * @property {string} action e.g. `user.deactivated`
 * @property {string} entityType
 * @property {string | null} entityId
 * @property {Record<string, unknown> | null} before
 * @property {Record<string, unknown> | null} after
 * @property {AuditActor | null} actor null if the actor was deleted
 * @property {string | null} ipAddress
 * @property {string | null} userAgent
 * @property {string} createdAt
 */

/**
 * @typedef {object} Language
 * @property {string} code
 * @property {string} name
 * @property {string} nativeName
 * @property {boolean} isDefault
 */

/**
 * @typedef {object} MessageResponse
 * @property {string} message
 */

/**
 * A language as admins see it (`/api/admin/languages`).
 * @typedef {Language & { isActive: boolean, createdAt: string }} AdminLanguage
 */

/**
 * One area of a translation status (courses, emails, app text…).
 * @typedef {object} TranslationArea
 * @property {string} key
 * @property {string} label
 * @property {string | null} [hint]
 * @property {number} done
 * @property {number} total
 * @property {number} percent
 * @property {number} [missingCount]
 * @property {{ id: string, label: string, link: string }[]} [missing] first 100 missing items
 * @property {string | null} [link] where to translate the whole area (app text)
 * @property {boolean} [builtIn] the base text is in this language, so nothing to translate
 */

/**
 * How much is translated into a language. `percent` averages the areas.
 * @typedef {object} TranslationStatus
 * @property {Language & { isActive: boolean }} language
 * @property {number} done
 * @property {number} total
 * @property {number} percent
 * @property {boolean} [complete]
 * @property {TranslationArea[]} areas
 */

/**
 * @typedef {object} AppTextItem
 * @property {string} key the English text
 * @property {string} area where the app uses it (store, account, general…)
 * @property {string | null} value
 * @property {string | null} updatedAt
 */

/**
 * @typedef {object} AppTextList
 * @property {string} language
 * @property {boolean} isSource English: the texts themselves, nothing to translate
 * @property {number} total
 * @property {number} translated
 * @property {AppTextItem[]} items
 */

// ---- Media -------------------------------------------------------------------

/** @typedef {'video' | 'document' | 'caption' | 'image'} MediaKind */

/**
 * A file reference inside a course. `url` is a signed link that expires at `urlExpiresAt`
 * (re-fetch the course to get a fresh one).
 * @typedef {object} AssetRef
 * @property {string} id
 * @property {MediaKind} kind
 * @property {string | null} title
 * @property {string} originalName
 * @property {string} mimeType
 * @property {number} sizeBytes
 * @property {string} [url]
 * @property {string} [urlExpiresAt]
 * @property {string} [downloadUrl] resources marked downloadable
 */

/**
 * A library file. `languageCode` null = Shared (lessons in any language may use it).
 * @typedef {AssetRef & {
 *   languageCode: string | null,
 *   folder: { id: string, name: string } | null,
 *   uploadedBy: { id: string, name: string } | null,
 *   createdAt: string,
 * }} MediaAsset
 */

/**
 * A folder inside a language (or Shared). Its language never changes.
 * @typedef {object} MediaFolder
 * @property {string} id
 * @property {string | null} parentId
 * @property {string | null} languageCode null = Shared
 * @property {string} name
 * @property {number} fileCount files directly inside
 * @property {number} folderCount folders directly inside
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/**
 * @typedef {object} MediaPlaceCounts
 * @property {number} fileCount every file in the language (or Shared)
 * @property {number} rootFileCount files at its top level (in no folder)
 * @property {number} folderCount
 */

/**
 * The library tree: languages and Shared are the top level; folders are flat.
 * @typedef {object} MediaTree
 * @property {(MediaPlaceCounts & { code: string, name: string, nativeName: string, isActive: boolean, isDefault: boolean })[]} languages
 * @property {MediaPlaceCounts} shared
 * @property {MediaFolder[]} folders
 */

/**
 * @typedef {object} MediaUsage
 * @property {{ courseId: string, courseSlug: string, lessonId: string, languageCode: string, usedAs: 'video' | 'document' | 'resource' | 'caption', captionLanguageCode?: string }[]} lessons
 * @property {{ courseId: string, courseSlug: string }[]} courseCovers
 * @property {number} publishedVersions
 */

/** @typedef {MediaAsset & { usage: MediaUsage }} MediaAssetDetail */

// ---- Courses -----------------------------------------------------------------

/** @typedef {'draft' | 'published' | 'archived'} CourseStatus */
/** @typedef {'video' | 'document' | 'text'} LessonType */

/**
 * @typedef {object} Price
 * @property {string} currency ISO code, e.g. `GBP`
 * @property {number} amountMinor e.g. 49900 = 499.00
 */

/**
 * @typedef {object} LiveVersionSummary
 * @property {string} languageCode
 * @property {string} [versionId]
 * @property {number} versionNumber
 * @property {string} publishedAt
 * @property {boolean} hasUnpublishedChanges the draft changed after this version
 */

/**
 * @typedef {object} CourseListItem
 * @property {string} id
 * @property {string} slug
 * @property {CourseStatus} status
 * @property {string | null} title
 * @property {string} fallbackLanguageCode
 * @property {string[]} languages languages the draft has text in
 * @property {LiveVersionSummary[]} liveVersions
 * @property {number} moduleCount
 * @property {number} lessonCount
 * @property {number | null} accessDurationDays null = no expiry
 * @property {Price[]} prices
 * @property {string} contentUpdatedAt
 * @property {string | null} firstPublishedAt
 * @property {string | null} archivedAt
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/**
 * @typedef {object} LessonTranslation
 * @property {string} title
 * @property {string | null} summary
 * @property {string | null} body
 * @property {AssetRef | null} video
 * @property {AssetRef | null} document
 * @property {{ id: string, title: string, downloadable: boolean, asset: AssetRef }[]} resources
 * @property {{ languageCode: string, asset: AssetRef }[]} captions
 * @property {string} updatedAt
 */

/**
 * @typedef {object} CourseLesson
 * @property {string} id
 * @property {LessonType} type
 * @property {number} position
 * @property {number | null} estimatedMinutes
 * @property {boolean} [isPreview] free preview on the public course page
 * @property {Record<string, LessonTranslation>} translations by language code
 */

/**
 * @typedef {object} CourseModule
 * @property {string} id
 * @property {number} position
 * @property {Record<string, { title: string, description: string | null }>} translations
 * @property {CourseLesson[]} lessons
 */

/**
 * The editable draft, from `GET /api/admin/courses/:id` and every change.
 * @typedef {object} CourseDetail
 * @property {string} id
 * @property {string} slug
 * @property {CourseStatus} status
 * @property {string} fallbackLanguageCode
 * @property {number | null} accessDurationDays
 * @property {AssetRef | null} coverImage
 * @property {string | null} firstPublishedAt
 * @property {string | null} archivedAt
 * @property {string} contentUpdatedAt
 * @property {string} createdAt
 * @property {string} updatedAt
 * @property {Price[]} prices
 * @property {Record<string, { title: string, summary: string | null, description: string | null, updatedAt: string }>} translations
 * @property {LiveVersionSummary[]} liveVersions
 * @property {CourseModule[]} modules
 */

/**
 * @typedef {object} SnapshotIssue
 * @property {string} code e.g. `VIDEO_MISSING`, `LESSON_FALLBACK`
 * @property {string} message
 * @property {string} [lessonId]
 * @property {string} [moduleId]
 */

/**
 * What students see in one language. `contentLanguage` says which language each part is in
 * (differs from `languageCode` when the fallback language is used).
 * @typedef {object} CourseSnapshot
 * @property {string} [languageCode]
 * @property {string} title
 * @property {string | null} summary
 * @property {string | null} description
 * @property {string} [contentLanguage]
 * @property {AssetRef | null} [coverImage]
 * @property {number | null} accessDurationDays
 * @property {{ lessonCount: number, moduleCount: number, estimatedMinutes: number }} [stats]
 * @property {{ id: string, title: string, description: string | null, contentLanguage?: string, lessons: (Omit<LessonTranslation, 'updatedAt'> & { id: string, type: LessonType, estimatedMinutes: number | null, contentLanguage?: string })[] }[]} modules
 */

/**
 * @typedef {object} CoursePreview
 * @property {boolean} canPublish
 * @property {SnapshotIssue[]} errors block publishing
 * @property {SnapshotIssue[]} warnings e.g. parts shown in the fallback language
 * @property {CourseSnapshot | null} snapshot
 */

/**
 * @typedef {object} PublishedVersion
 * @property {string} languageCode
 * @property {string} versionId
 * @property {number} versionNumber
 * @property {string} publishedAt
 * @property {SnapshotIssue[]} warnings
 */

/**
 * @typedef {object} CourseVersion
 * @property {string} id
 * @property {string} languageCode
 * @property {number} versionNumber
 * @property {string} title
 * @property {string | null} changeNote
 * @property {{ lessonCount: number, moduleCount: number, estimatedMinutes: number }} stats
 * @property {boolean} isLive
 * @property {{ id: string, name: string } | null} publishedBy
 * @property {string} publishedAt
 */

/**
 * @typedef {object} LiveCourse
 * @property {string} requestedLanguage
 * @property {string} servedLanguage
 * @property {string} versionId
 * @property {number} versionNumber
 * @property {string} publishedAt
 * @property {CourseStatus} courseStatus
 * @property {CourseSnapshot} snapshot
 */

// ---- Pages and FAQs ----------------------------------------------------------

/**
 * @typedef {object} PageListItem
 * @property {string} id
 * @property {string} slug
 * @property {boolean} isSystem privacy policy, terms and refund policy: always exist
 * @property {{ languageCode: string, draftTitle: string, publishedAt: string | null, isPublished: boolean, hasUnpublishedChanges: boolean }[]} translations
 * @property {string} updatedAt
 */

/**
 * @typedef {object} PageTranslation
 * @property {string} languageCode
 * @property {string} draftTitle
 * @property {string} draftBody
 * @property {string | null} publishedTitle
 * @property {string | null} publishedBody
 * @property {string | null} publishedAt
 * @property {boolean} isPublished
 * @property {boolean} hasUnpublishedChanges
 * @property {string} updatedAt
 */

/**
 * @typedef {object} PageDetail
 * @property {string} id
 * @property {string} slug
 * @property {boolean} isSystem
 * @property {PageTranslation[]} translations
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/**
 * @typedef {object} Faq
 * @property {string} id
 * @property {string | null} category
 * @property {number} position
 * @property {boolean} isPublished
 * @property {Record<string, { question: string, answer: string }>} translations
 * @property {string} createdAt
 * @property {string} updatedAt
 */

// ---------------------------------------------------------------- Phase 3: enrolments

/** @typedef {'active' | 'expired' | 'revoked'} EnrolmentStatus */
/** @typedef {EnrolmentStatus | 'completed' | 'in_progress'} EnrolmentFilterStatus */

/**
 * @typedef {object} ProgressSummary
 * @property {number} completedLessons
 * @property {number} totalLessons
 * @property {number} percent 0-100
 */

/**
 * @typedef {object} Enrolment
 * @property {string} id
 * @property {EnrolmentStatus} status
 * @property {'manual' | 'purchase'} source
 * @property {string} grantedAt
 * @property {{ id: string, name: string | null } | null} grantedBy
 * @property {string | null} expiresAt null = never expires
 * @property {string | null} revokedAt
 * @property {{ id: string, name: string | null } | null} revokedBy
 * @property {string | null} revokeReason
 * @property {string | null} note
 * @property {string | null} completedAt
 * @property {string | null} lastAccessedAt
 * @property {{ id: string, email: string, firstName: string, lastName: string, status: UserStatus }} student
 * @property {{ id: string, slug: string, title: string | null, status: CourseStatus }} course
 * @property {ProgressSummary} progress
 * @property {EnrolmentPayment} payment summary of the non-voided course payments
 */

/**
 * @typedef {object} EnrolmentPayment
 * @property {'paid' | 'free' | 'unpaid'} status
 * @property {number} totalMinor
 * @property {string | null} currency
 * @property {string | null} lastPaidAt
 */

/**
 * @typedef {object} LessonProgress
 * @property {'not_started' | 'in_progress' | 'completed'} status
 * @property {number} positionSeconds
 * @property {number | null} durationSeconds
 * @property {string | null} completedAt
 * @property {string | null} lastViewedAt
 */

/**
 * @typedef {Enrolment & {
 *   version: { id: string, versionNumber: number, languageCode: string, publishedAt: string } | null,
 *   modules: { id: string, title: string | null, lessons: { id: string, title: string, type: LessonType, estimatedMinutes: number | null, progress: LessonProgress }[] }[],
 *   resume: { lessonId: string, lessonTitle: string, moduleId: string, positionSeconds: number } | null,
 * }} EnrolmentDetail
 */

// ---------------------------------------------------------------- Phase 4: assessments

/** @typedef {'single' | 'multiple' | 'true_false' | 'text'} QuestionType */
/** @typedef {{ id: string, label: string, isCorrect: boolean }} QuestionOption */

/**
 * @typedef {object} QuestionInput
 * @property {QuestionType} type
 * @property {string} prompt Markdown
 * @property {string | null} [explanation]
 * @property {number} [points] 1-100
 * @property {{ label: string, isCorrect: boolean }[]} [options] single / multiple
 * @property {boolean} [correctAnswer] true_false
 */

/**
 * @typedef {object} Question
 * @property {string} id
 * @property {string} bankId
 * @property {string} bankTitle
 * @property {QuestionType} type
 * @property {string} prompt
 * @property {string | null} explanation
 * @property {number} points
 * @property {number} position
 * @property {QuestionOption[]} options
 * @property {number} usedInAssessments
 */

/**
 * @typedef {object} QuestionBank
 * @property {string} id
 * @property {string} title
 * @property {string | null} description
 * @property {{ id: string, slug: string, title: string | null } | null} course
 * @property {number} questionCount
 * @property {{ id: string, name: string | null } | null} createdBy
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/** @typedef {QuestionBank & { questions: Question[] }} QuestionBankDetail */

/** @typedef {'draft' | 'published' | 'archived'} AssessmentStatus */
/** @typedef {'score' | 'feedback' | 'answers' | 'none'} ResultVisibility */

/**
 * Settings as sent to the API (create / update).
 * @typedef {object} AssessmentSettings
 * @property {string} title
 * @property {string | null} instructions
 * @property {string | null} moduleId
 * @property {boolean} isRequired
 * @property {'always' | 'after_lessons'} unlockRule
 * @property {number} passingScore
 * @property {number | null} timeLimitMinutes
 * @property {number | null} maxAttempts
 * @property {number | null} questionsPerAttempt
 * @property {boolean} shuffleQuestions
 * @property {boolean} shuffleOptions
 * @property {ResultVisibility} resultVisibility
 * @property {number | null} retakeWaitHours
 * @property {number | null} retakeWindowDays
 * @property {{ amountMinor: number, currency: string } | null} retakeFee
 */

/**
 * @typedef {object} Assessment
 * @property {string} id
 * @property {string} title
 * @property {string | null} instructions
 * @property {AssessmentStatus} status
 * @property {{ id: string, slug: string, title: string | null, status: CourseStatus }} course
 * @property {{ id: string, title: string | null } | null} module
 * @property {boolean} isRequired
 * @property {'always' | 'after_lessons'} unlockRule
 * @property {number} passingScore
 * @property {number | null} timeLimitMinutes
 * @property {number | null} maxAttempts
 * @property {number | null} questionsPerAttempt
 * @property {boolean} shuffleQuestions
 * @property {boolean} shuffleOptions
 * @property {ResultVisibility} resultVisibility
 * @property {{ waitHours: number | null, windowDays: number | null, fee: { amountMinor: number, currency: string } | null }} retake
 * @property {number} questionCount
 * @property {number} totalPoints
 * @property {{ attempts: number, students: number, graded: number, passed: number, pendingReview: number, passRate: number | null, averagePercent: number | null }} stats
 * @property {string | null} publishedAt
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/** @typedef {Assessment & { questions: Question[] }} AssessmentDetail */

/** @typedef {'in_progress' | 'pending_review' | 'graded'} AttemptStatus */
/** @typedef {AttemptStatus | 'passed' | 'failed'} AttemptFilterStatus */

/**
 * @typedef {object} Attempt
 * @property {string} id
 * @property {{ id: string, title: string }} assessment
 * @property {{ id: string, slug: string, title: string | null }} course
 * @property {{ id: string, email: string, firstName: string, lastName: string }} student
 * @property {string} enrolmentId
 * @property {number} attemptNumber
 * @property {boolean} isRetake
 * @property {AttemptStatus} status
 * @property {string} startedAt
 * @property {string | null} deadlineAt
 * @property {string | null} submittedAt
 * @property {boolean} timedOut
 * @property {number | null} scorePoints
 * @property {number} maxPoints
 * @property {number | null} scorePercent
 * @property {number} passingScore
 * @property {boolean | null} passed
 * @property {string | null} gradedAt
 * @property {{ id: string, name: string | null } | null} gradedBy null = graded automatically
 * @property {ResultVisibility} resultVisibility
 * @property {string | null} resultsReleasedAt
 * @property {'not_required' | 'waived' | 'paid' | 'unpaid'} retakeFeeStatus
 * @property {string | null} retakeGrantId
 * @property {string | null} retakePaymentId the retake-fee payment that paid for this attempt
 */

/**
 * @typedef {object} AttemptQuestion
 * @property {string} id
 * @property {QuestionType} type
 * @property {string} prompt
 * @property {string | null} explanation
 * @property {number} points
 * @property {QuestionOption[]} options
 * @property {{ optionIds: string[], text: string | null, answeredAt: string } | null} answer
 * @property {boolean | null} isCorrect
 * @property {number | null} pointsAwarded
 * @property {boolean} needsGrading
 * @property {string | null} graderComment
 * @property {{ id: string, name: string | null } | null} gradedBy
 * @property {string | null} gradedAt
 */

/** @typedef {Attempt & { questions: AttemptQuestion[] }} AttemptDetail */

/**
 * @typedef {object} Eligibility
 * @property {string} status available, retake_available, in_progress, awaiting_grading, passed, locked, no_attempts_left, waiting, deadline_passed, fee_required, no_access, unavailable
 * @property {boolean} canStart
 * @property {number} attemptsUsed
 * @property {number | null} attemptsAllowed
 * @property {string | null} nextAvailableAt
 * @property {string | null} retakeDeadline
 * @property {{ amountMinor: number, currency: string } | null} retakeFee
 * @property {boolean} feeWaived
 * @property {boolean} [feePaid] the next retake is paid by a recorded payment
 * @property {boolean} [feeCreditAvailable] a recorded retake-fee payment is waiting to be used
 * @property {{ id: string, waiveWait: boolean, waiveFee: boolean, expiresAt: string | null } | null} grant
 */

/**
 * @typedef {object} RetakeGrant
 * @property {string} id
 * @property {{ id: string, email: string, firstName: string, lastName: string }} student
 * @property {'active' | 'used' | 'revoked' | 'expired'} status
 * @property {boolean} waiveWait
 * @property {boolean} waiveFee
 * @property {string | null} expiresAt
 * @property {string} reason
 * @property {{ id: string, name: string | null } | null} grantedBy
 * @property {string} createdAt
 * @property {string | null} usedAt
 * @property {{ id: string, attemptNumber: number } | null} usedAttempt
 * @property {string | null} revokedAt
 */

// ---------------------------------------------------------------- Phase 5: payments

/**
 * Money fields of a new payment.
 * @typedef {object} PaymentInput
 * @property {number} amountMinor 0 only with `complimentary`
 * @property {string} currency
 * @property {'bank_transfer' | 'cash' | 'card' | 'cheque' | 'complimentary' | 'other'} method
 * @property {string} [reference]
 * @property {string} [note]
 * @property {string} [paidAt] ISO datetime; default now
 */

/**
 * @typedef {object} Payment
 * @property {string} id
 * @property {'course' | 'retake_fee'} purpose
 * @property {'paid' | 'voided'} status
 * @property {{ id: string, email: string, firstName: string, lastName: string }} student
 * @property {{ id: string, slug: string, title: string | null }} course
 * @property {string | null} enrolmentId
 * @property {{ id: string, title: string } | null} assessment
 * @property {number} amountMinor
 * @property {string} currency
 * @property {string} method
 * @property {string | null} reference
 * @property {string | null} note
 * @property {string} paidAt
 * @property {{ id: string, name: string | null } | null} recordedBy
 * @property {string} createdAt
 * @property {{ attemptId: string, attemptNumber: number, usedAt: string } | null} usedFor
 * @property {{ at: string, by: { id: string, name: string | null } | null, reason: string } | null} voided
 * @property {{ id: string, number: string } | null} [order] online payments: the order (refund it instead of voiding)
 */

/**
 * @typedef {object} OrderItem
 * @property {string} courseId
 * @property {string} title course title when bought
 * @property {number} unitAmountMinor list price
 * @property {number} discountMinor
 * @property {number} amountMinor price paid
 * @property {string | null} enrolmentId set once paid
 */

/**
 * An order paid online (Stripe Checkout).
 * @typedef {object} Order
 * @property {string} id
 * @property {string} number e.g. "ORD-1001"
 * @property {'pending' | 'processing' | 'paid' | 'failed' | 'expired' | 'refunded' | 'partially_refunded'} status
 * @property {string} currency
 * @property {number} subtotalMinor list prices
 * @property {number} discountMinor coupon discount
 * @property {number} taxMinor
 * @property {number} totalMinor charged, tax included
 * @property {number} refundedMinor
 * @property {string | null} couponCode
 * @property {string | null} receiptUrl Stripe's receipt page
 * @property {string | null} paymentReference Stripe payment id (`pi_…`; `test_…` in test mode)
 * @property {string | null} failureReason
 * @property {string | null} paidAt
 * @property {string | null} refundedAt
 * @property {string} createdAt
 * @property {{ id: string, email: string, firstName: string, lastName: string }} student
 * @property {OrderItem[]} items
 */

/**
 * @typedef {object} Coupon
 * @property {string} id
 * @property {string} code upper case
 * @property {string | null} description
 * @property {'percent' | 'amount'} discountType
 * @property {number | null} percentOff 1-100
 * @property {number | null} amountOffMinor
 * @property {string | null} currency for amount coupons
 * @property {string[] | null} courseIds null = every course
 * @property {boolean} newCustomersOnly first purchase only
 * @property {string | null} startsAt
 * @property {string | null} endsAt exclusive
 * @property {number | null} maxRedemptions null = unlimited
 * @property {number} [redemptions] paid orders that used it
 * @property {boolean} isActive
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/** @typedef {{ currency: string, amountMinor: number, count: number }} PaymentTotal */

/**
 * @typedef {object} CertificateTemplateInput
 * @property {string} name
 * @property {string} [heading] e.g. "Certificate of Completion"
 * @property {string} [statement] line above the credential, e.g. "has successfully completed"
 * @property {string | null} [footerText]
 * @property {string | null} [signatoryName]
 * @property {string | null} [signatoryTitle]
 * @property {string | null} [logoAssetId] image from the media library
 * @property {string | null} [signatureAssetId] image from the media library
 * @property {string} [accentColor] `#RRGGBB`
 */

/**
 * Reusable branding for certificates.
 * @typedef {object} CertificateTemplate
 * @property {string} id
 * @property {string} name
 * @property {string} heading
 * @property {string} statement
 * @property {string | null} footerText
 * @property {string | null} signatoryName
 * @property {string | null} signatoryTitle
 * @property {AssetRef | null} logo
 * @property {AssetRef | null} signature
 * @property {string} accentColor
 * @property {{ courses: number, certificates: number }} usage
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/**
 * @typedef {object} CertificateSettings
 * @property {string} courseId
 * @property {boolean} enabled
 * @property {{ id: string, name: string } | null} template
 * @property {string | null} credentialName null = the course title
 * @property {string} defaultCredentialName
 * @property {number | null} validityMonths null = never expires
 * @property {string | null} updatedAt
 * @property {{ active: number, expired: number, revoked: number }} certificates
 */

/** @typedef {'active' | 'expired' | 'revoked' | 'superseded'} CertificateStatus */

/**
 * @typedef {object} Certificate
 * @property {string} id
 * @property {string} number e.g. 3DG-7K2M-QX9P
 * @property {CertificateStatus} status
 * @property {{ id: string, email: string, firstName: string, lastName: string }} student
 * @property {{ id: string, slug: string, title: string | null }} course
 * @property {string} enrolmentId
 * @property {string} studentName as printed
 * @property {string} credentialName as printed
 * @property {{ id: string, name: string } | null} template
 * @property {'automatic' | 'manual' | 'reissue'} issueType
 * @property {boolean} override issued without meeting the requirements
 * @property {string | null} issueReason
 * @property {{ id: string, name: string | null } | null} issuedBy
 * @property {string} issuedAt
 * @property {string} awardedAt
 * @property {string | null} expiresAt
 * @property {string} verifyUrl
 * @property {{ id: string, number: string } | null} replaces
 * @property {{ id: string, number: string, at: string } | null} replacedBy
 * @property {{ at: string, by: { id: string, name: string | null } | null, reason: string } | null} revoked
 * @property {{ id: string, note: string | null, requestedAt: string } | null} [renewalRequest] the student asked to renew it
 */

/**
 * @typedef {object} CertificateEligibility
 * @property {boolean} certificatesEnabled
 * @property {boolean} lessonsComplete
 * @property {string | null} [lessonsCompletedAt]
 * @property {boolean} [accessRevoked]
 * @property {{ id: string, title: string, passed: boolean }[]} requiredAssessments
 * @property {boolean} eligible
 * @property {('certificates_off' | 'access_revoked' | 'lessons' | 'assessments')[]} [missing]
 */

/**
 * @typedef {object} EnrolmentCertificate
 * @property {string} enrolmentId
 * @property {CertificateEligibility} eligibility
 * @property {Certificate | null} current the valid or expired certificate
 * @property {Certificate[]} certificates every certificate, newest first
 */

// ---- Notifications (Phase 7) -------------------------------------------------

/** @typedef {'account' | 'course' | 'payment' | 'assessment' | 'certificate' | 'support'} EmailCategory */
/** @typedef {'queued' | 'sending' | 'sent' | 'failed' | 'skipped' | 'cancelled'} NotificationStatus */

/**
 * @typedef {object} EmailTemplate
 * @property {string} key
 * @property {string} name
 * @property {string} description
 * @property {EmailCategory} category
 * @property {'email_course_updates' | 'email_assessment_reminders' | 'email_certification_notices' | null} preference student setting that turns it off
 * @property {boolean} optional staff can switch it off
 * @property {boolean} sensitive contains a one-time link; text never shown in the log
 * @property {boolean} enabled
 * @property {string[]} [customLanguages] languages with edited text (list only)
 * @property {string | null} [updatedAt]
 */

/**
 * @typedef {object} EmailTemplateVariable
 * @property {string} name used as {{name}}
 * @property {string} label
 * @property {string} sample
 * @property {boolean} required must stay in the text
 * @property {boolean} common available in every email
 */

/**
 * @typedef {EmailTemplate & {
 *   variables: EmailTemplateVariable[],
 *   defaultText: { subject: string, body: string },
 *   translations: { languageCode: string, subject: string, body: string, updatedAt: string, updatedBy: { id: string, name: string } | null }[],
 * }} EmailTemplateDetail
 */

/**
 * @typedef {object} NotificationSettings
 * @property {number[]} courseExpiryDays
 * @property {number[]} certificateExpiryDays
 * @property {number[]} retakeDeadlineDays
 * @property {string | null} renewalUrl
 * @property {string} defaultRenewalUrl used when renewalUrl is empty
 * @property {number} maxAttempts
 * @property {string | null} remindersRanAt
 * @property {string} updatedAt
 * @property {'console' | 'smtp'} transport console = printed, not sent
 * @property {boolean} backgroundWorker
 * @property {number} reminderIntervalMinutes
 */

/**
 * @typedef {object} Notification
 * @property {string} id
 * @property {string} to
 * @property {{ id: string, name: string } | null} user
 * @property {string} templateKey
 * @property {string} templateName
 * @property {EmailCategory} category
 * @property {string} languageCode
 * @property {string} subject
 * @property {NotificationStatus} status
 * @property {'template_off' | 'preference_off' | 'account_inactive' | null} skipReason
 * @property {string | null} skipReasonText
 * @property {number} attempts
 * @property {number} maxAttempts
 * @property {string | null} nextAttemptAt
 * @property {string | null} lastError
 * @property {string | null} sentAt
 * @property {boolean} isTest
 * @property {boolean} sensitive
 * @property {{ type: string, id: string } | null} related
 * @property {{ id: string, name: string } | null} createdBy
 * @property {string} createdAt
 * @property {string} updatedAt
 * @property {boolean} canRetry
 * @property {boolean} canCancel
 */

/**
 * @typedef {Notification & {
 *   body: string | null,
 *   bodyHidden: boolean,
 *   deliveries: { id: number, attemptedAt: string, success: boolean, error: string | null, response: string | null }[],
 * }} NotificationDetail
 */

/**
 * @typedef {object} NotificationSummary
 * @property {Record<NotificationStatus, number>} total
 * @property {Record<NotificationStatus, number>} lastSevenDays
 * @property {string | null} remindersRanAt
 */

/**
 * @typedef {object} Announcement
 * @property {string} id
 * @property {string} courseId
 * @property {string} title
 * @property {string} body
 * @property {'active' | 'all'} audience
 * @property {number} recipientCount
 * @property {{ id: string, name: string } | null} createdBy
 * @property {string} createdAt
 * @property {{ sent: number, queued: number, failed: number, skipped: number }} emails
 */

export {}

/**
 * @typedef {object} Dashboard
 * @property {7 | 30 | 90} days
 * @property {string} timeZone
 * @property {string} generatedAt
 * @property {{ published: number, draft: number, archived: number } | null} courses
 * @property {{ active: number, new: number, previous: number } | null} students
 * @property {{ active: number, new: number, previous: number, completed: number, previousCompleted: number, expiringSoon: number, series: { date: string, enrolments: number, completions: number }[], topCourses: { id: string, title: string, status: string, active: number, total: number, completed: number, completionRate: number }[] } | null} enrolments
 * @property {{ pendingReview: number, attempts: number, passRate: number | null, previousPassRate: number | null } | null} assessments
 * @property {{ totals: { currency: string, amountMinor: number, count: number, previousMinor: number }[], currency: string | null, series: { date: string, amountMinor: number }[] } | null} payments
 * @property {{ issued: number, previous: number, valid: number, expiringSoon: number, renewalRequests: number } | null} certificates
 * @property {{ failed: number, waiting: number, sent: number } | null} emails
 * @property {{ id: string, action: string, entityType: string, entityId: string | null, actorId: string | null, actorName: string | null, createdAt: string }[] | null} activity
 */
