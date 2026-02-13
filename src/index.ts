import {
  ApolloServerPlugin,
  GraphQLRequestListener,
  GraphQLRequestContext,
  GraphQLRequestExecutionListener,
  GraphQLFieldResolverParams,
  GraphQLRequestListenerDidResolveField,
} from '@apollo/server'
import { GraphQLResolveInfo } from 'graphql'

interface AutoProjectAndPopulateContext {
  $project?: Record<string, 1>
  populate?: any[]
}

interface FieldWithAstNode {
  astNode?: {
    directives?: Array<{ name: { value: string } }>
  }
}

interface SmartFetchPluginOptions {
  excludePaths?: string[]
}

const getRequestedFields = (info: GraphQLResolveInfo): Record<string, any> => {
  const parseSelectionSet = (
    selectionSet: any,
    fragments: Record<string, any> = {}
  ): Record<string, any> => {
    return selectionSet?.selections?.reduce((fields: any, selection: any) => {
      if (selection?.kind === 'Field') {
        if (selection?.selectionSet) {
          fields[selection.name.value] = parseSelectionSet(selection?.selectionSet, fragments)
        } else {
          fields[selection.name.value] = true
        }
      } else if (selection?.kind === 'FragmentSpread') {
        const fragmentFields = fragments[selection.name.value]
        if (fragmentFields) {
          Object.assign(fields, fragmentFields)
        }
      }
      return fields
    }, {})
  }

  const fragments = info.fragments || {}
  const parsedFragments: Record<string, any> = {}

  Object.entries(fragments).forEach(([name, fragment]) => {
    parsedFragments[name] = parseSelectionSet(fragment.selectionSet, parsedFragments)
  })

  return parseSelectionSet(info?.fieldNodes[0]?.selectionSet, parsedFragments)
}

const buildProjectionAndPopulate = (
  requestedFields: Record<string, any>,
  excludePaths: string[] = []
) => {
  const populate: any[] = []

  // Default subfields for known nested objects (if not explicitly provided)
  const defaultSubfields: Record<string, string> = {
    position: 'title department _id',
    branch: 'name location _id',
  }

  // Helper function to process nested fields recursively
  const processFields = (fields: Record<string, any>, path: string = '', parentPopulate?: any) => {
    const projectionFields: string[] = []

    for (const [key, value] of Object.entries(fields)) {
      if (excludePaths.includes(key) || key === '__typename') continue

      const fieldPath = path ? `${path}.${key}` : key

      if (typeof value === 'object' && value !== null) {
        // Handle nested object (potential population)
        const subFields = Object.keys(value)
          .filter((k) => !excludePaths.includes(k) && k !== '__typename')
          .map((k) => (typeof value[k] === 'object' ? k : k))

        if (subFields.length > 0 || defaultSubfields[key]) {
          const selectFields =
            subFields.length > 0 ? subFields.join(' ') : defaultSubfields[key] || ''

          if (parentPopulate) {
            // Nested population under a parent
            if (!parentPopulate.populate) parentPopulate.populate = []
            const newPopulate = {
              path: key,
              select: selectFields,
            }
            parentPopulate.populate.push(newPopulate)
            projectionFields.push(key)
            // Recursively process deeper nesting
            processFields(value, fieldPath, newPopulate)
          } else {
            // Top-level population
            const newPopulate = {
              path: key,
              select: selectFields,
            }
            populate.push(newPopulate)
            projectionFields.push(key)
            // Recursively process deeper nesting
            processFields(value, fieldPath, newPopulate)
          }
        } else {
          // Skipping nested object as it has no subfields
        }
      } else if (typeof value === 'boolean' && value) {
        // Simple field to include in projection
        projectionFields.push(key)
      }
    }

    // Update the parent's select field if applicable
    if (parentPopulate && projectionFields.length > 0) {
      parentPopulate.select = projectionFields.join(' ')
    }

    return projectionFields
  }

  const rootProjection = processFields(requestedFields)

  return { populate, rootProjection }
}

function convertPopulateToProject(populate: any[]) {
  const project: any = {}

  // Function to process select fields
  const processSelect = (select: string, prefix: string = '') => {
    const fields = select.split(' ')
    fields.forEach((field) => {
      // Handle *id special case
      if (field === '*id') field = '_id'
      if (field) {
        project[prefix + field] = 1
      }
    })
  }

  // Function to process populate array recursively
  const processPopulate = (populates: any[], prefix: string = '') => {
    populates.forEach((pop) => {
      if (pop.select) {
        processSelect(pop.select, prefix + pop.path + '.')
      }
      if (pop.populate) {
        processPopulate(pop.populate, prefix + pop.path + '.')
      }
    })
  }

  // Process the root level populate array
  populate.forEach((item) => {
    // Process the select fields at root level
    if (item.select) {
      processSelect(item.select)
    }
    // Process nested populate
    if (item.populate) {
      processPopulate(item.populate)
    }
  })

  return project
}

const createSmartFetchPlugin = (options: SmartFetchPluginOptions = {}): ApolloServerPlugin => {
  const { excludePaths = [] } = options

  return {
    async requestDidStart(): Promise<GraphQLRequestListener<AutoProjectAndPopulateContext>> {
      return {
        async executionDidStart(
          requestContext: GraphQLRequestContext<AutoProjectAndPopulateContext>
        ): Promise<GraphQLRequestExecutionListener<AutoProjectAndPopulateContext>> {
          return {
            willResolveField({
              source,
              args,
              contextValue,
              info,
            }: GraphQLFieldResolverParams<
              any,
              AutoProjectAndPopulateContext
            >): void | GraphQLRequestListenerDidResolveField {
              if (!contextValue.$project || !contextValue.populate) {
                const fieldName = info.fieldName
                const parentType = info.parentType

                if (typeof (parentType as any).getFields === 'function') {
                  const fields = (parentType as any).getFields()
                  const fieldDef = fields[fieldName] as FieldWithAstNode

                  if (fieldDef && fieldDef.astNode && fieldDef.astNode.directives) {
                    for (const directive of fieldDef.astNode.directives) {
                      if (directive.name.value === 'smartFetch') {
                        const requestedFields = getRequestedFields(info)
                        const { populate, rootProjection } = buildProjectionAndPopulate(
                          requestedFields,
                          excludePaths
                        )

                        const finalPopulate = populate

                        // Attach projection and populate options to the context
                        const project: any = {}

                        if (rootProjection) {
                          rootProjection.forEach((field) => {
                            project[field] = 1
                          })
                        }

                        contextValue.$project = project
                        contextValue.populate = finalPopulate
                      }
                    }
                  }
                }
              }
            },
          }
        },
      }
    },
  }
}

export {
  createSmartFetchPlugin,
  AutoProjectAndPopulateContext,
  SmartFetchPluginOptions,
  buildProjectionAndPopulate,
}
