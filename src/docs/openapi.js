const unauthorizedResponse = {
	description: "Authentication required. The request has no valid session.",
	content: {
		"application/json": {
			example: { message: "Authentication required" },
		},
	},
};

const openApiSpec = {
	openapi: "3.0.3",
	info: {
		title: "Kizuna Rail API",
		version: "1.0.0",
		description:
			"API documentation for the Kizuna Rail train booking application.",
	},
	servers: [
		{
			url: "/",
			description: "Current application server",
		},
	],
	tags: [
		{
			name: "Trips",
			description: "Scenic train trip information",
		},
		{
			name: "Schedules",
			description: "Trip schedule information",
		},
		{
			name: "Trains",
			description: "Train information",
		},
		{
			name: "Stations",
			description: "Train station information",
		},
		{
			name: "Bookings",
			description: "Booking management information",
		},
		{
			name: "Ticket Classes",
			description: "Ticket class availability and pricing information",
		},
		{
			name: "Users",
			description: "User account management",
		},
	],
	paths: {
		"/api/users": {
			get: {
				tags: ["Users"],
				summary: "Get user accounts",
				description:
					"Admins can view all user accounts using pagination, sorting, role filtering, and keyword searching. Search is case-insensitive across display name, username, and email. Customers can only view their own account. Requires authentication.",
				parameters: [
					{
						name: "page",
						in: "query",
						required: false,
						description: "Page number. Defaults to 1.",
						schema: {
							type: "integer",
							minimum: 1,
							default: 1,
						},
					},
					{
						name: "limit",
						in: "query",
						required: false,
						description:
							"Number of users per page. Defaults to 10 and cannot exceed 50.",
						schema: {
							type: "integer",
							minimum: 1,
							maximum: 50,
							default: 10,
						},
					},
					{
						name: "sortBy",
						in: "query",
						required: false,
						description: "Field used to sort users.",
						schema: {
							type: "string",
							enum: ["username", "displayName", "email", "createdAt"],
							default: "username",
						},
					},
					{
						name: "sortOrder",
						in: "query",
						required: false,
						description: "Sort direction.",
						schema: {
							type: "string",
							enum: ["asc", "desc"],
							default: "asc",
						},
					},
					{
						name: "role",
						in: "query",
						required: false,
						description: "Filter users by account role.",
						schema: {
							type: "string",
							enum: ["customer", "admin"],
							example: "customer",
						},
					},
					{
						name: "search",
						in: "query",
						required: false,
						description:
							"Case-insensitive keyword search across display name, username, and email. Maximum 100 characters.",
						schema: {
							type: "string",
							maxLength: 100,
							example: "Samuel",
						},
					},
				],
				responses: {
					200: {
						description: "User accounts retrieved successfully.",
						content: {
							"application/json": {
								schema: {
									type: "object",
									properties: {
										users: {
											type: "array",
											items: {
												$ref: "#/components/schemas/UserProfile",
											},
										},
										currentUser: {
											type: "object",
											properties: {
												id: { type: "string" },
												role: {
													type: "string",
													enum: ["admin", "customer"],
												},
											},
										},
										pagination: {
											type: "object",
											description:
												"Pagination and filter metadata returned for admin requests.",
											properties: {
												currentPage: { type: "integer", example: 1 },
												pageSize: { type: "integer", example: 10 },
												totalItems: { type: "integer", example: 23 },
												totalPages: { type: "integer", example: 3 },
												hasNextPage: { type: "boolean", example: true },
												hasPreviousPage: { type: "boolean", example: false },
												sortBy: { type: "string", example: "username" },
												sortOrder: {
													type: "string",
													enum: ["asc", "desc"],
													example: "asc",
												},
												filters: {
													type: "object",
													description:
														"Active role and keyword search filters.",
													properties: {
														role: {
															type: "string",
															nullable: true,
															enum: ["customer", "admin"],
															example: "customer",
														},
														search: {
															type: "string",
															nullable: true,
															example: "Samuel",
														},
													},
												},
											},
										},
									},
								},
							},
						},
					},
					400: {
						description:
							"Invalid pagination, sorting, role filter, or search parameters.",
					},
					401: {
						description: "Authentication required.",
					},
					500: {
						description: "Failed to fetch users.",
					},
				},
			},
		},

		"/api/users/{id}": {
			get: {
				tags: ["Users"],
				summary: "Get a user by ID",
				description:
					"Admins can view any account. Customers can only view their own account.",
				parameters: [
					{
						name: "id",
						in: "path",
						required: true,
						schema: { type: "string" },
					},
				],
				responses: {
					200: {
						description: "User retrieved successfully.",
						content: {
							"application/json": {
								schema: {
									$ref: "#/components/schemas/UserProfile",
								},
							},
						},
					},
					400: { description: "Invalid user ID." },
					401: { description: "Authentication required." },
					403: { description: "Forbidden." },
					404: { description: "User not found." },
					500: { description: "Failed to fetch user." },
				},
			},
			put: {
				tags: ["Users"],
				summary: "Update a user account",
				description:
					"Users can update their own account. Admins can update any account. Role and password hash cannot be changed through this endpoint.",
				parameters: [
					{
						name: "id",
						in: "path",
						required: true,
						schema: { type: "string" },
					},
				],
				requestBody: {
					required: true,
					content: {
						"application/json": {
							schema: {
								type: "object",
								properties: {
									displayName: { type: "string" },
									username: { type: "string" },
									email: {
										type: "string",
										format: "email",
									},
								},
							},
						},
					},
				},
				responses: {
					200: {
						description: "User updated successfully.",
						content: {
							"application/json": {
								schema: {
									type: "object",
									properties: {
										message: {
											type: "string",
											example: "User updated successfully",
										},
										user: {
											$ref: "#/components/schemas/UserProfile",
										},
									},
									required: ["message", "user"],
								},
							},
						},
					},
					400: { description: "Invalid update data." },
					401: { description: "Authentication required." },
					403: { description: "Forbidden." },
					404: { description: "User not found." },
					409: {
						description: "Username or email already exists.",
					},
					500: { description: "Failed to update user." },
				},
			},
			delete: {
				tags: ["Users"],
				summary: "Delete a user account",
				description:
					"Users can delete their own account. Admins can delete any account. Deleting your own account ends your session.",
				parameters: [
					{
						name: "id",
						in: "path",
						required: true,
						schema: { type: "string" },
					},
				],
				responses: {
					200: {
						description: "User account deleted successfully.",
					},
					400: { description: "Invalid user ID." },
					401: { description: "Authentication required." },
					403: { description: "Forbidden." },
					404: { description: "User not found." },
					500: { description: "Failed to delete user." },
				},
			},
		},
		"/api/bookings": {
			get: {
				tags: ["Bookings"],
						"/api/bookings": {
			get: {
				tags: ["Bookings"],
				summary: "Get a paginated list of bookings",
				description:
					"Returns bookings in stable, paginated result sets. Admins receive all bookings. Customers receive only their own bookings: those linked to their account (`userId`) or that include their email in `passengers`. Requires authentication.",
				parameters: [
					{
						name: "page",
						in: "query",
						description: "Page number to return. Defaults to 1.",
						schema: { type: "integer", minimum: 1, default: 1 },
					},
					{
						name: "pageSize",
						in: "query",
						description: "Number of bookings per page. Defaults to 10 and cannot exceed 50.",
						schema: { type: "integer", minimum: 1, maximum: 50, default: 10 },
					},
					{
						name: "sort",
						in: "query",
						description: "Field to sort by.",
						schema: { type: "string", enum: ["bookingDate", "createdAt", "ticketClass", "totalPrice"], default: "createdAt" },
					},
					{
						name: "order",
						in: "query",
						description: "Sort direction.",
						schema: { type: "string", enum: ["asc", "desc"], default: "asc" },
					},
					{
						name: "ticketClass",
						in: "query",
						description: "Filter by ticket class (standard, premium, first).",
						schema: { type: "string", enum: ["standard", "premium", "first"] },
					},
					{
						name: "startDate",
						in: "query",
						description: "Filter bookings created on or after this date (YYYY-MM-DD).",
						schema: { type: "string", format: "date" },
					},
					{
						name: "endDate",
						in: "query",
						description: "Filter bookings created on or before this date (YYYY-MM-DD).",
						schema: { type: "string", format: "date" },
					},
				],
				responses: {
					200: {
						description: "Bookings retrieved successfully.",
						content: {
							"application/json": {
								schema: {
									type: "object",
									properties: {
										data: {
											type: "array",
											items: {
												$ref: "#/components/schemas/Booking",
											},
										},
										pagination: {
											type: "object",
											properties: {
												page: { type: "integer", example: 1 },
												pageSize: { type: "integer", example: 10 },
												totalItems: { type: "integer", example: 24 },
												totalPages: { type: "integer", example: 3 },
												hasNextPage: { type: "boolean", example: true },
												hasPreviousPage: { type: "boolean", example: false },
											},
										},
										sort: {
											type: "object",
											properties: {
												field: { type: "string", example: "createdAt" },
												order: { type: "string", example: "asc" },
											},
										},
										filters: {
											type: "object",
											properties: {
												ticketClass: { type: "string", nullable: true },
												startDate: { type: "string", nullable: true },
												endDate: { type: "string", nullable: true },
											},
										},
									},
								},
							},
						},
					},
					400: {
						description: "Invalid query parameters.",
					},
					401: {
						description: "Authentication required.",
					},
					500: {
						description: "Unable to load bookings.",
					},
				},
			},
		},
				responses: {
					200: {
						description: "Bookings retrieved successfully.",
						content: {
							"application/json": {
								schema: {
									type: "object",
									properties: {
										data: {
											type: "array",
											items: {
												$ref: "#/components/schemas/Booking",
											},
										},
										pagination: {
											type: "object",
											properties: {
												page: { type: "integer", example: 1 },
												pageSize: { type: "integer", example: 10 },
												totalItems: { type: "integer", example: 24 },
												totalPages: { type: "integer", example: 3 },
												hasNextPage: { type: "boolean", example: true },
												hasPreviousPage: { type: "boolean", example: false },
											},
										},
										sort: {
											type: "object",
											properties: {
												field: { type: "string", example: "createdAt" },
												order: { type: "string", example: "asc" },
											},
										},
										filters: {
											type: "object",
											properties: {
												ticketClass: { type: "string", nullable: true },
												startDate: { type: "string", nullable: true },
												endDate: { type: "string", nullable: true },
											},
										},
									},
								},
							},
						},
					},
					400: {
						description: "Invalid query parameters.",
						content: {
							"application/json": {
								example: {
									error: "page must be an integer >= 1 and pageSize an integer between 1 and 50",
								},
							},
						},
					},
					401: unauthorizedResponse,
					500: {
						description: "Unable to load bookings.",
						content: {
							"application/json": {
								example: {
									error: "Unable to load bookings.",
								},
							},
						},
					},
				},
			},
		},
		"/api/bookings/{id}": {
			parameters: [
				{
					name: "id",
					in: "path",
					required: true,
					description: "Booking confirmation code.",
					schema: {
						type: "string",
					},
					example: "JRDC07XW6Y",
				},
			],
			put: {
				tags: ["Bookings"],
				summary: "Update a booking",
				description:
					"Updates editable fields (`ticketClass`, `selectedDay`, `passengers`) of a booking. Requires authentication. Admins can update any booking; customers can only update bookings linked to their account (`userId`) or that include their email in `passengers`.",
				requestBody: {
					required: true,
					content: {
						"application/json": {
							schema: {
								type: "object",
								properties: {
									ticketClass: {
										type: "string",
									},
									selectedDay: {
										type: "string",
									},
									passengers: {
										type: "array",
										minItems: 1,
										items: {
											type: "object",
											required: ["firstName", "lastName", "email", "phone"],
											properties: {
												firstName: { type: "string" },
												lastName: { type: "string" },
												email: { type: "string", format: "email" },
												phone: { type: "string" },
											},
										},
									},
								},
							},
							example: {
								ticketClass: "first-class",
								selectedDay: "2026-12-10",
							},
						},
					},
				},
				responses: {
					200: {
						description: "Booking updated successfully.",
						content: {
							"application/json": {
								schema: {
									type: "object",
									properties: {
										booking: {
											$ref: "#/components/schemas/Booking",
										},
									},
								},
							},
						},
					},
					400: {
						description: "Invalid update payload or missing editable fields.",
						content: {
							"application/json": {
								example: {
									error:
										"Provide at least one field to update (ticketClass, selectedDay, or passengers).",
								},
							},
						},
					},
					403: {
						description:
							"User does not have permission to update this booking.",
						content: {
							"application/json": {
								example: {
									error: "You do not have permission to update this booking.",
								},
							},
						},
					},
					404: {
						description: "Booking not found.",
						content: {
							"application/json": {
								example: {
									error: "Booking not found.",
								},
							},
						},
					},
					500: {
						description: "Unable to update booking.",
						content: {
							"application/json": {
								example: {
									error: "Unable to update booking.",
								},
							},
						},
					},
				},
			},
			delete: {
				tags: ["Bookings"],
				summary: "Delete a booking",
				description:
					"Deletes a booking by confirmation code. Requires authentication. Admins can delete any booking; customers can only delete bookings linked to their account (`userId`) or that include their email in `passengers`.",
				responses: {
					200: {
						description: "Booking deleted successfully.",
						content: {
							"application/json": {
								schema: {
									type: "object",
									properties: {
										message: { type: "string" },
										id: { type: "string" },
									},
								},
								example: {
									message: "Booking deleted successfully.",
									id: "JRDC07XW6Y",
								},
							},
						},
					},
					403: {
						description:
							"User does not have permission to delete this booking.",
						content: {
							"application/json": {
								example: {
									error: "You do not have permission to delete this booking.",
								},
							},
						},
					},
					404: {
						description: "Booking not found.",
						content: {
							"application/json": {
								example: {
									error: "Booking not found.",
								},
							},
						},
					},
					500: {
						description: "Unable to delete booking.",
						content: {
							"application/json": {
								example: {
									error: "Unable to delete booking.",
								},
							},
						},
					},
				},
			},
		},
		"/api/trips": {
			get: {
				tags: ["Trips"],
				summary: "Get a paginated list of trips",
				description:
					"Returns scenic train trips in stable, paginated result sets. Results can be filtered by region, season, and a keyword found in the trip name or description.",
				parameters: [
					{
						name: "page",
						in: "query",
						description: "Page number to return. Defaults to 1.",
						schema: {
							type: "integer",
							minimum: 1,
							default: 1,
						},
					},
					{
						name: "limit",
						in: "query",
						description:
							"Number of trips per page. Defaults to 10 and cannot exceed 100.",
						schema: {
							type: "integer",
							minimum: 1,
							maximum: 100,
							default: 10,
						},
					},
					{
						name: "region",
						in: "query",
						description: "Optional trip region, such as central or kansai.",
						schema: { type: "string" },
					},
					{
						name: "season",
						in: "query",
						description: "Optional best season, such as spring or autumn.",
						schema: { type: "string" },
					},
					{
						name: "search",
						in: "query",
						description:
							"Optional case-insensitive keyword matched against trip names and descriptions.",
						schema: { type: "string" },
					},
				],
				responses: {
					200: {
						description: "Trips retrieved successfully.",
						content: {
							"application/json": {
								schema: {
									type: "object",
									properties: {
										trips: {
											type: "array",
											items: {
												$ref: "#/components/schemas/Trip",
											},
										},
										pagination: {
											type: "object",
											required: [
												"page",
												"limit",
												"totalItems",
												"totalPages",
												"hasPreviousPage",
												"hasNextPage",
											],
											properties: {
												page: { type: "integer", example: 1 },
												limit: { type: "integer", example: 10 },
												totalItems: { type: "integer", example: 24 },
												totalPages: { type: "integer", example: 3 },
												hasPreviousPage: { type: "boolean", example: false },
												hasNextPage: { type: "boolean", example: true },
											},
										},
										filters: {
											type: "object",
											properties: {
												region: {
													type: "string",
													nullable: true,
													example: "central",
												},
												season: {
													type: "string",
													nullable: true,
													example: "spring",
												},
												search: {
													type: "string",
													nullable: true,
													example: "scenic",
												},
											},
										},
										filterOptions: {
											type: "object",
											properties: {
												regions: { type: "array", items: { type: "string" } },
												seasons: { type: "array", items: { type: "string" } },
											},
										},
									},
								},
							},
						},
					},
					400: {
						description: "Invalid pagination or filter parameters.",
						content: {
							"application/json": {
								example: {
									message:
										"page must be a positive integer and limit must be a positive integer no greater than 100.",
								},
							},
						},
					},
					500: {
						description: "Unable to retrieve trips.",
					},
				},
			},
			post: {
				tags: ["Trips"],
				summary: "Create a trip",
				description: "Creates a new trip. Requires an authenticated administrator.",
				requestBody: {
					required: true,
					content: {
						"application/json": {
							schema: { $ref: "#/components/schemas/Trip" },
						},
					},
				},
				responses: {
					201: {
						description: "Trip created successfully.",
						content: {
							"application/json": {
								schema: { $ref: "#/components/schemas/Trip" },
							},
						},
					},
					400: { description: "Invalid trip details." },
					401: { description: "Authentication required." },
					403: { description: "Administrator access required." },
					409: { description: "A trip with this ID already exists." },
					500: { description: "Unable to create trip." },
				},
			},
		},
		"/api/trips/{id}": {
			get: {
				tags: ["Trips"],
				summary: "Get a trip by ID",
				parameters: [
					{
						name: "id",
						in: "path",
						required: true,
						description: "The unique trip ID.",
						schema: {
							type: "string",
						},
					},
				],
				responses: {
					200: {
						description: "Trip retrieved successfully.",
						content: {
							"application/json": {
								schema: {
									$ref: "#/components/schemas/Trip",
								},
							},
						},
					},
					404: {
						description: "Trip not found.",
					},
					500: {
						description: "Unable to retrieve trip.",
					},
				},
			},
		},
		"/api/trips/{id}/schedules": {
			get: {
				tags: ["Schedules"],
				summary: "Get schedules for a trip",
				description:
					"Returns schedules for a specific trip, optionally filtered by operating month (1-12).",
				parameters: [
					{
						name: "id",
						in: "path",
						required: true,
						description: "The unique trip ID or slug.",
						schema: {
							type: "string",
							example: "alpine-panorama",
						},
					},
					{
						name: "month",
						in: "query",
						required: false,
						description: "Optional month filter as an integer from 1 to 12.",
						schema: {
							type: "integer",
							minimum: 1,
							maximum: 12,
							example: 4,
						},
					},
				],
				responses: {
					200: {
						description: "Schedules retrieved successfully.",
						content: {
							"application/json": {
								schema: {
									type: "array",
									items: {
										$ref: "#/components/schemas/Schedule",
									},
								},
							},
						},
					},
					400: {
						description:
							"Invalid month query parameter (must be an integer between 1 and 12).",
					},
					500: {
						description: "Failed to fetch schedules for trip.",
					},
				},
			},
		},
		"/api/trains": {
			get: {
				tags: ["Trains"],
				summary: "Get a paginated list of trains",
				description:
					"Returns trains sorted by name ascending, then ID ascending. Supports case-insensitive literal keyword search across names, operators, and descriptions. Results remain paginated. Out-of-range pages return an empty trains array.",
				parameters: [
					{
						name: "page",
						in: "query",
						description: "Positive whole-number page number.",
						schema: {
							type: "integer",
							minimum: 1,
							default: 1,
						},
					},
					{
						name: "limit",
						in: "query",
						description: "Number of trains per page, up to 100.",
						schema: {
							type: "integer",
							minimum: 1,
							maximum: 100,
							default: 10,
						},
					},
					{
						name: "search",
						in: "query",
						description:
							"Optional literal keyword matched against train names, operators, and descriptions. Surrounding whitespace is trimmed. Empty searches return all trains. Repeated or bracketed search parameters are rejected. Search must not exceed 100 characters after trimming.",
						schema: {
							type: "string",
						},
						example: "JR",
					},
				],
				responses: {
					200: {
						description: "Trains retrieved successfully.",
						content: {
							"application/json": {
								schema: {
									type: "object",
									required: ["trains", "filters", "pagination"],
									properties: {
										trains: {
											type: "array",
											items: {
												$ref: "#/components/schemas/Train",
											},
										},
										filters: {
											type: "object",
											required: ["search"],
											properties: {
												search: {
													type: "string",
													description:
														"The trimmed search value applied to the query.",
													example: "JR",
												},
											},
										},
										pagination: {
											type: "object",
											required: [
												"page",
												"limit",
												"totalItems",
												"totalPages",
												"hasPreviousPage",
												"hasNextPage",
											],
											properties: {
												page: {
													type: "integer",
													minimum: 1,
													example: 1,
												},
												limit: {
													type: "integer",
													minimum: 1,
													maximum: 100,
													example: 10,
												},
												totalItems: {
													type: "integer",
													minimum: 0,
													example: 23,
												},
												totalPages: {
													type: "integer",
													minimum: 0,
													example: 3,
												},
												hasPreviousPage: {
													type: "boolean",
													example: false,
												},
												hasNextPage: {
													type: "boolean",
													example: true,
												},
											},
										},
									},
								},
							},
						},
					},
					400: {
						description:
							"Invalid pagination parameters, limit above 100, or invalid search parameters. Search must be a single string of at most 100 characters after trimming.",
						content: {
							"application/json": {
								schema: {
									type: "object",
									required: ["error"],
									properties: {
										error: { type: "string" },
									},
								},
								example: {
									error: "Page and limit must be positive whole numbers.",
								},
							},
						},
					},
					500: {
						description: "Unable to retrieve trains.",
					},
				},
			},
		},
		"/api/trains/{id}": {
			get: {
				tags: ["Trains"],
				summary: "Get a train by ID",
				parameters: [
					{
						name: "id",
						in: "path",
						required: true,
						schema: {
							type: "string",
						},
					},
				],
				responses: {
					200: {
						description: "Train retrieved successfully.",
						content: {
							"application/json": {
								schema: {
									$ref: "#/components/schemas/Train",
								},
							},
						},
					},
					404: {
						description: "Train not found.",
					},
					500: {
						description: "Unable to retrieve train.",
					},
				},
			},
		},
		"/api/stations": {
			get: {
				tags: ["Stations"],
				summary: "Get all stations",
				description: "Returns a list of all train stations.",
				responses: {
					200: {
						description: "Stations retrieved successfully.",
						content: {
							"application/json": {
								schema: {
									type: "array",
									items: {
										$ref: "#/components/schemas/Station",
									},
								},
							},
						},
					},
					500: {
						description: "Failed to fetch stations.",
					},
				},
			},
		},
		"/api/stations/{id}": {
			get: {
				tags: ["Stations"],
				summary: "Get a station by ID",
				parameters: [
					{
						name: "id",
						in: "path",
						required: true,
						description: "The unique station ID (e.g., nagoya, osaka).",
						schema: {
							type: "string",
							example: "nagoya",
						},
					},
				],
				responses: {
					200: {
						description: "Station retrieved successfully.",
						content: {
							"application/json": {
								schema: {
									$ref: "#/components/schemas/Station",
								},
							},
						},
					},
					404: {
						description: "Station not found.",
					},
					500: {
						description: "Failed to fetch station.",
					},
				},
			},
		},
		"/api/ticket-classes": {
			get: {
				tags: ["Ticket Classes"],
				summary: "Get ticket classes",
				description:
					"Returns all ticket classes or only the classes available for a requested weekday.",
				parameters: [
					{
						name: "day",
						in: "query",
						required: false,
						description:
							"Optional weekday used to filter ticket-class availability.",
						schema: {
							type: "string",
							enum: [
								"monday",
								"tuesday",
								"wednesday",
								"thursday",
								"friday",
								"saturday",
								"sunday",
							],
						},
					},
				],
				responses: {
					200: {
						description: "Ticket classes retrieved successfully.",
						content: {
							"application/json": {
								schema: {
									type: "object",
									properties: {
										ticketClasses: {
											type: "array",
											items: {
												$ref: "#/components/schemas/TicketClass",
											},
										},
									},
								},
							},
						},
					},
					400: {
						description: "The day query parameter is invalid.",
					},
					500: {
						description: "Unable to retrieve ticket classes.",
					},
				},
			},
		},
	},
	components: {
		schemas: {
			UserProfile: {
				type: "object",
				properties: {
					_id: { type: "string" },
					displayName: { type: "string" },
					username: { type: "string" },
					email: { type: "string", format: "email" },
					role: {
						type: "object",
						properties: {
							name: {
								type: "string",
								enum: ["admin", "customer"],
							},
						},
					},
				},
			},
			Booking: {
				type: "object",
				properties: {
					id: { type: "string", example: "JRDC07XW6Y" },
					createdAt: { type: "string", format: "date-time" },
					userId: {
						type: "string",
						nullable: true,
						description:
							"ID of the user account that created the booking, if any.",
					},
					scheduleId: { type: "string" },
					tripId: { type: "string", example: "winter-wetlands" },
					ticketClass: { type: "string" },
					selectedDay: { type: "string", example: "monday" },
					passengers: {
						type: "array",
						items: {
							type: "object",
							required: ["firstName", "lastName", "email", "phone"],
							properties: {
								firstName: { type: "string" },
								lastName: { type: "string" },
								email: { type: "string" },
								phone: { type: "string" },
							},
						},
					},
				},
			},
			Trip: {
				type: "object",
				properties: {
					id: { type: "string", example: "trip-001" },
					name: { type: "string" },
					description: { type: "string" },
					region: { type: "string" },
					startStation: { type: "string" },
					endStation: { type: "string" },
					duration: { type: "string" },
					distance: { type: "number" },
					highlights: {
						type: "array",
						items: { type: "string" },
					},
					bestSeason: { type: "string" },
					operatingMonths: {
						type: "array",
						items: { type: "integer" },
					},
					imageUrl: { type: "string" },
				},
			},
			Schedule: {
				type: "object",
				properties: {
					id: { type: "number", example: 1 },
					tripId: { type: "string", example: "alpine-panorama" },
					trainId: { type: "string", example: "shinano-express" },
					departureTime: { type: "string", example: "09:00" },
					arrivalTime: { type: "string", example: "12:30" },
					daysOfWeek: {
						type: "array",
						items: { type: "string" },
						example: ["Monday", "Wednesday", "Friday"],
					},
					price: { type: "number", example: 120 },
					availableSeats: { type: "integer", example: 40 },
				},
			},
			TicketClass: {
				type: "object",
				properties: {
					class: { type: "string", example: "standard" },
					name: { type: "string", example: "Standard Class" },
					pricePerKm: { type: "number", example: 80 },
					amenities: {
						type: "array",
						items: { type: "string" },
					},
					description: { type: "string" },
					availableDays: {
						type: "array",
						items: {
							type: "string",
							enum: [
								"monday",
								"tuesday",
								"wednesday",
								"thursday",
								"friday",
								"saturday",
								"sunday",
							],
						},
					},
				},
			},
			Train: {
				type: "object",
				properties: {
					id: { type: "string" },
					name: { type: "string" },
					operator: { type: "string" },
					type: { type: "string" },
					maxSpeedKmh: { type: "number" },
					capacity: { type: "number" },
					powerSource: { type: "string" },
					description: { type: "string" },
					bestFor: { type: "string" },
					imageUrl: { type: "string" },
				},
			},
			Station: {
				type: "object",
				properties: {
					id: { type: "string", example: "nagoya" },
					name: { type: "string", example: "Nagoya Station" },
					prefecture: { type: "string", example: "Aichi" },
					region: { type: "string", example: "Chubu" },
					facilities: {
						type: "array",
						items: { type: "string" },
						example: ["wifi", "luggage_storage", "restaurants"],
					},
					description: { type: "string" },
				},
			},
		},
	},
};

export default openApiSpec;
